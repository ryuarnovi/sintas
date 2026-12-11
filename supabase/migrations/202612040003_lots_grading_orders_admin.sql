-- Migration 003: Tabel operasional lots, lot_photos, gradings, reference_prices, orders, payments, inspections, dan admin_audit_logs.

CREATE TABLE IF NOT EXISTS public.lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  commodity_id uuid NOT NULL REFERENCES public.commodities(id) ON DELETE RESTRICT,
  location_id uuid NOT NULL REFERENCES public.locations(id) ON DELETE RESTRICT,
  variety text,
  initial_weight_kg numeric(10, 2) NOT NULL CHECK (initial_weight_kg > 0),
  available_weight_kg numeric(10, 2) NOT NULL CHECK (available_weight_kg >= 0 AND available_weight_kg <= initial_weight_kg),
  harvested_at timestamptz NOT NULL,
  current_grade public.grade_level,
  remaining_fresh_hours integer CHECK (remaining_fresh_hours IS NULL OR remaining_fresh_hours >= 0),
  recommended_price_per_kg integer CHECK (recommended_price_per_kg IS NULL OR recommended_price_per_kg > 0),
  floor_price_per_kg integer CHECK (floor_price_per_kg IS NULL OR floor_price_per_kg >= 0),
  final_price_per_kg integer CHECK (final_price_per_kg IS NULL OR final_price_per_kg > 0),
  price_breakdown jsonb,
  status public.lot_status NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_lots_updated_at
  BEFORE UPDATE ON public.lots
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_lots_farmer_id ON public.lots (farmer_id);
CREATE INDEX IF NOT EXISTS idx_lots_location_id ON public.lots (location_id);
CREATE INDEX IF NOT EXISTS idx_lots_active_map
  ON public.lots (status, current_grade, commodity_id)
  WHERE status = 'published' AND available_weight_kg > 0;

CREATE TABLE IF NOT EXISTS public.lot_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES public.lots(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  perceptual_hash text NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  capture_point geography(Point, 4326),
  width_px integer CHECK (width_px IS NULL OR width_px > 0),
  height_px integer CHECK (height_px IS NULL OR height_px > 0),
  size_bytes integer CHECK (size_bytes IS NULL OR size_bytes > 0),
  is_primary boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lot_photos_lot_id ON public.lot_photos (lot_id);
CREATE INDEX IF NOT EXISTS idx_lot_photos_phash ON public.lot_photos (perceptual_hash);

CREATE TABLE IF NOT EXISTS public.gradings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES public.lots(id) ON DELETE CASCADE,
  photo_id uuid NOT NULL REFERENCES public.lot_photos(id) ON DELETE CASCADE,
  model_name text NOT NULL,
  rubric_version text NOT NULL,
  is_valid_photo boolean NOT NULL,
  rejection_reason text,
  raw_grade public.grade_level,
  effective_grade public.grade_level,
  confidence_pct integer NOT NULL CHECK (confidence_pct BETWEEN 0 AND 100),
  downgraded_by_safety_rule boolean NOT NULL DEFAULT false,
  estimated_remaining_hours integer CHECK (estimated_remaining_hours IS NULL OR estimated_remaining_hours >= 0),
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_response jsonb,
  admin_corrected_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_correction_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gradings_lot_id ON public.gradings (lot_id);

CREATE TABLE IF NOT EXISTS public.reference_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commodity_id uuid NOT NULL REFERENCES public.commodities(id) ON DELETE CASCADE,
  regency text NOT NULL,
  price_per_kg integer NOT NULL CHECK (price_per_kg > 0),
  supply_factor numeric(4, 2) NOT NULL DEFAULT 1.00 CHECK (supply_factor BETWEEN 0.50 AND 1.50),
  effective_date date NOT NULL DEFAULT CURRENT_DATE,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_reference_prices_commodity_regency_date UNIQUE (commodity_id, regency, effective_date)
);

CREATE INDEX IF NOT EXISTS idx_reference_prices_lookup
  ON public.reference_prices (commodity_id, regency, effective_date DESC);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE,
  lot_id uuid NOT NULL REFERENCES public.lots(id) ON DELETE RESTRICT,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  quantity_kg numeric(10, 2) NOT NULL CHECK (quantity_kg > 0),
  unit_price_per_kg integer NOT NULL CHECK (unit_price_per_kg > 0),
  total_amount integer NOT NULL CHECK (total_amount > 0),
  buyer_note text,
  status public.order_status NOT NULL DEFAULT 'pending_farmer',
  payment_due_at timestamptz,
  confirmed_at timestamptz,
  paid_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_orders_distinct_parties CHECK (buyer_id <> farmer_id)
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON public.orders (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_farmer_id ON public.orders (farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_lot_id ON public.orders (lot_id);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL,
  external_reference text NOT NULL UNIQUE,
  payment_url text,
  amount integer NOT NULL CHECK (amount > 0),
  status public.payment_status NOT NULL DEFAULT 'pending',
  raw_webhook_payload jsonb,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments (order_id);

CREATE TABLE IF NOT EXISTS public.inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  inspector_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decision public.inspection_decision NOT NULL,
  reason_code text,
  notes text,
  photo_paths text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id uuid NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs (created_at DESC);
