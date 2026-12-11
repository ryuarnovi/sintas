-- Migration 005: Row Level Security (RLS) seluruh tabel public dan konfigurasi Storage buckets.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Memeriksa apakah user saat ini berbagi pesanan yang sudah dikonfirmasi dengan target_profile_id untuk akses kontak.
CREATE OR REPLACE FUNCTION public.shares_confirmed_order(p_target_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.status IN ('pending_payment', 'paid', 'accepted', 'rejected')
      AND (
        (o.buyer_id = auth.uid() AND o.farmer_id = p_target_profile_id)
        OR (o.farmer_id = auth.uid() AND o.buyer_id = p_target_profile_id)
      )
  );
$$;

-- Mencegah user non-admin mengubah kolom hak istimewa (role, verification_status, kuota AI) melalui UPDATE langsung.
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.ai_quota_monthly IS DISTINCT FROM OLD.ai_quota_monthly
       OR NEW.ai_quota_used IS DISTINCT FROM OLD.ai_quota_used THEN
      RAISE EXCEPTION 'Anda tidak diizinkan mengubah kolom hak istimewa profil.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privileged_columns();

-- Aktifkan RLS di seluruh tabel public.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commodities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lot_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gradings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. profiles (hanya field publik non-PII)
CREATE POLICY "profiles_select_public"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- 2. profile_contacts (PII ketat)
CREATE POLICY "profile_contacts_select_restricted"
  ON public.profile_contacts FOR SELECT
  USING (
    profile_id = auth.uid()
    OR public.is_admin()
    OR public.shares_confirmed_order(profile_id)
  );

CREATE POLICY "profile_contacts_insert_own"
  ON public.profile_contacts FOR INSERT
  WITH CHECK (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "profile_contacts_update_own"
  ON public.profile_contacts FOR UPDATE
  USING (profile_id = auth.uid() OR public.is_admin())
  WITH CHECK (profile_id = auth.uid() OR public.is_admin());

-- 3. locations (marker publik penjual dapat dibaca publik jika memiliki lot tayang)
CREATE POLICY "locations_select_public_or_own"
  ON public.locations FOR SELECT
  USING (
    owner_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.lots l
      WHERE l.location_id = locations.id
        AND l.status = 'published'
        AND l.available_weight_kg > 0
    )
  );

CREATE POLICY "locations_insert_own"
  ON public.locations FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "locations_update_own"
  ON public.locations FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "locations_delete_own"
  ON public.locations FOR DELETE
  USING (owner_id = auth.uid() OR public.is_admin());

-- 4. commodities & reference_prices
CREATE POLICY "commodities_select_active"
  ON public.commodities FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "commodities_admin_write"
  ON public.commodities FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "reference_prices_select_all"
  ON public.reference_prices FOR SELECT
  USING (true);

CREATE POLICY "reference_prices_admin_write"
  ON public.reference_prices FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. lots
CREATE POLICY "lots_select_published_own_or_ordered"
  ON public.lots FOR SELECT
  USING (
    status = 'published'
    OR farmer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.lot_id = lots.id AND o.buyer_id = auth.uid()
    )
  );

CREATE POLICY "lots_insert_farmer"
  ON public.lots FOR INSERT
  WITH CHECK (
    farmer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'farmer'
    )
  );

CREATE POLICY "lots_update_farmer_or_admin"
  ON public.lots FOR UPDATE
  USING (farmer_id = auth.uid() OR public.is_admin())
  WITH CHECK (farmer_id = auth.uid() OR public.is_admin());

-- 6. lot_photos
CREATE POLICY "lot_photos_select_via_lot"
  ON public.lot_photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.lots l
      WHERE l.id = lot_photos.lot_id
        AND (
          l.status = 'published'
          OR l.farmer_id = auth.uid()
          OR public.is_admin()
          OR EXISTS (
            SELECT 1 FROM public.orders o WHERE o.lot_id = l.id AND o.buyer_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "lot_photos_insert_owner"
  ON public.lot_photos FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lots l WHERE l.id = lot_photos.lot_id AND l.farmer_id = auth.uid()
    )
  );

-- 7. gradings
CREATE POLICY "gradings_select_via_lot"
  ON public.gradings FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.lots l
      WHERE l.id = gradings.lot_id
        AND (
          l.status = 'published'
          OR l.farmer_id = auth.uid()
          OR public.is_admin()
          OR EXISTS (
            SELECT 1 FROM public.orders o WHERE o.lot_id = l.id AND o.buyer_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "gradings_insert_owner_or_admin"
  ON public.gradings FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.lots l WHERE l.id = gradings.lot_id AND l.farmer_id = auth.uid()
    )
  );

CREATE POLICY "gradings_update_admin_only"
  ON public.gradings FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. orders
CREATE POLICY "orders_select_party_or_admin"
  ON public.orders FOR SELECT
  USING (
    buyer_id = auth.uid()
    OR farmer_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "orders_update_party_or_admin"
  ON public.orders FOR UPDATE
  USING (
    buyer_id = auth.uid()
    OR farmer_id = auth.uid()
    OR public.is_admin()
  )
  WITH CHECK (
    buyer_id = auth.uid()
    OR farmer_id = auth.uid()
    OR public.is_admin()
  );

-- 9. payments (tidak ada izin UPDATE dari client; mutasi status paid hanya lewat webhook service_role)
CREATE POLICY "payments_select_party_or_admin"
  ON public.payments FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = payments.order_id
        AND (o.buyer_id = auth.uid() OR o.farmer_id = auth.uid())
    )
  );

CREATE POLICY "payments_insert_buyer_or_admin"
  ON public.payments FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = payments.order_id AND o.buyer_id = auth.uid()
    )
  );

-- 10. inspections
CREATE POLICY "inspections_select_party_or_admin"
  ON public.inspections FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = inspections.order_id
        AND (o.buyer_id = auth.uid() OR o.farmer_id = auth.uid())
    )
  );

CREATE POLICY "inspections_insert_buyer"
  ON public.inspections FOR INSERT
  WITH CHECK (
    inspector_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = inspections.order_id AND o.buyer_id = auth.uid()
    )
  );

-- 11. admin_audit_logs
CREATE POLICY "admin_audit_logs_admin_only"
  ON public.admin_audit_logs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Storage Buckets & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('lot-photos', 'lot-photos', true, 1048576, ARRAY['image/webp', 'image/jpeg']),
  ('inspection-photos', 'inspection-photos', false, 1048576, ARRAY['image/webp', 'image/jpeg']),
  ('avatars', 'avatars', true, 524288, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "lot_photos_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'lot-photos');

CREATE POLICY "lot_photos_authenticated_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'lot-photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "inspection_photos_authenticated_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'inspection-photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "inspection_photos_owner_or_admin_read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'inspection-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_own_write"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_own_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
