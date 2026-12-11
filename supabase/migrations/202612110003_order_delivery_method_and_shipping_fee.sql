-- Migration 009: Opsi pengiriman oleh petani (pickup vs farmer_delivery), alamat tujuan, jarak, estimasi ongkir,
-- dan ongkir final yang dikonfirmasi petani pada tahap foto terbaru (Opsi B Hybrid).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    INNER JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'delivery_method' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.delivery_method AS ENUM ('pickup', 'farmer_delivery');
  END IF;
END
$$;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method public.delivery_method NOT NULL DEFAULT 'pickup',
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_distance_km numeric(8, 2),
  ADD COLUMN IF NOT EXISTS subtotal_amount integer NOT NULL DEFAULT 0 CHECK (subtotal_amount >= 0),
  ADD COLUMN IF NOT EXISTS delivery_fee_estimated integer NOT NULL DEFAULT 0 CHECK (delivery_fee_estimated >= 0),
  ADD COLUMN IF NOT EXISTS delivery_fee_final integer NOT NULL DEFAULT 0 CHECK (delivery_fee_final >= 0);

-- Backfill subtotal_amount untuk pesanan lama yang belum memilikinya.
UPDATE public.orders
SET subtotal_amount = total_amount
WHERE subtotal_amount = 0 AND total_amount > 0;
