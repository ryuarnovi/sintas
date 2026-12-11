-- Migration 007: Rekening bank & QRIS petani pada profile_contacts, bukti transfer pembayaran pada payments,
-- serta Storage bucket farmer-qris (publik) dan payment-proofs (privat).

ALTER TABLE public.profile_contacts
  ADD COLUMN IF NOT EXISTS bank_name text,
  ADD COLUMN IF NOT EXISTS bank_account_number text,
  ADD COLUMN IF NOT EXISTS bank_account_holder text,
  ADD COLUMN IF NOT EXISTS qris_image_path text;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS proof_storage_path text,
  ADD COLUMN IF NOT EXISTS proof_note text,
  ADD COLUMN IF NOT EXISTS proof_uploaded_at timestamptz;

-- Bucket Storage: farmer-qris (publik untuk tampilan QRIS petani) & payment-proofs (privat, signed URL 1 jam).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('farmer-qris', 'farmer-qris', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: farmer-qris (publik baca; petani upload/kelola di folder uid sendiri)
DROP POLICY IF EXISTS "storage_farmer_qris_public_read" ON storage.objects;
CREATE POLICY "storage_farmer_qris_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'farmer-qris');

DROP POLICY IF EXISTS "storage_farmer_qris_owner_insert" ON storage.objects;
CREATE POLICY "storage_farmer_qris_owner_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'farmer-qris'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "storage_farmer_qris_owner_update" ON storage.objects;
CREATE POLICY "storage_farmer_qris_owner_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'farmer-qris'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "storage_farmer_qris_owner_delete" ON storage.objects;
CREATE POLICY "storage_farmer_qris_owner_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'farmer-qris'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS: payment-proofs (privat: pembeli upload di folder order_id; pembeli, petani terkait, & admin dapat melihat)
DROP POLICY IF EXISTS "storage_payment_proofs_party_read" ON storage.objects;
CREATE POLICY "storage_payment_proofs_party_read"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'payment-proofs'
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

DROP POLICY IF EXISTS "storage_payment_proofs_buyer_insert" ON storage.objects;
CREATE POLICY "storage_payment_proofs_buyer_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id::text = (storage.foldername(name))[1]
        AND o.buyer_id = auth.uid()
    )
  );
