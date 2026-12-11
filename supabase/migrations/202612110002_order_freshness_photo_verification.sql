-- Migration 008: Alur verifikasi foto kondisi terbaru sayur sebelum pembayaran (awaiting_buyer_photo_confirm),
-- kolom foto terbaru pada public.orders, bucket privat order-freshness-photos, serta pembaruan RPC release_lot_stock.

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'awaiting_buyer_photo_confirm' AFTER 'pending_farmer';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS freshness_photo_path text,
  ADD COLUMN IF NOT EXISTS freshness_photo_note text,
  ADD COLUMN IF NOT EXISTS freshness_photo_uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS buyer_photo_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS buyer_photo_reject_reason text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('order-freshness-photos', 'order-freshness-photos', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: order-freshness-photos (petani upload di folder order_id; pembeli, petani terkait, & admin bisa baca)
DROP POLICY IF EXISTS "storage_order_freshness_party_read" ON storage.objects;
CREATE POLICY "storage_order_freshness_party_read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'order-freshness-photos'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.orders o
        WHERE o.id::text = (storage.foldername(name))[1]
          AND (o.buyer_id = auth.uid() OR o.farmer_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "storage_order_freshness_farmer_insert" ON storage.objects;
CREATE POLICY "storage_order_freshness_farmer_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'order-freshness-photos'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id::text = (storage.foldername(name))[1]
        AND o.farmer_id = auth.uid()
    )
  );

-- Perbarui release_lot_stock agar pembatalan juga diizinkan saat status awaiting_buyer_photo_confirm.
CREATE OR REPLACE FUNCTION public.release_lot_stock(
  p_order_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_is_admin boolean;
  v_order public.orders%ROWTYPE;
  v_lot public.lots%ROWTYPE;
  v_restored_weight numeric(10, 2);
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT (role = 'admin') INTO v_is_admin
  FROM public.profiles
  WHERE id = v_actor_id;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_actor_id <> v_order.buyer_id AND v_actor_id <> v_order.farmer_id AND NOT COALESCE(v_is_admin, false) THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin membatalkan pesanan ini.';
  END IF;

  IF v_order.status::text NOT IN ('pending_farmer', 'awaiting_buyer_photo_confirm', 'pending_payment') THEN
    RAISE EXCEPTION 'Pesanan dengan status % tidak dapat dibatalkan.', v_order.status;
  END IF;

  SELECT *
  INTO v_lot
  FROM public.lots
  WHERE id = v_order.lot_id
  FOR UPDATE;

  v_restored_weight := LEAST(v_lot.initial_weight_kg, v_lot.available_weight_kg + v_order.quantity_kg);

  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = v_order.id;

  UPDATE public.lots
  SET
    available_weight_kg = v_restored_weight,
    status = CASE
      WHEN status = 'ordered' AND (expires_at IS NULL OR expires_at > now())
        THEN 'published'::public.lot_status
      ELSE status
    END
  WHERE id = v_lot.id;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.release_lot_stock(uuid) TO authenticated;
