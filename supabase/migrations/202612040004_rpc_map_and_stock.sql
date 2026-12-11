-- Migration 004: Fungsi RPC geospasial peta (get_map_seller_markers) dan operasi stok atomik (reserve_lot_stock, release_lot_stock).

-- Mengagregasi lot tayang per titik lokasi publik penjual tanpa mengekspos PII (nomor HP/email).
CREATE OR REPLACE FUNCTION public.get_map_seller_markers(
  p_min_lng double precision,
  p_min_lat double precision,
  p_max_lng double precision,
  p_max_lat double precision,
  p_user_lng double precision DEFAULT NULL,
  p_user_lat double precision DEFAULT NULL,
  p_radius_km double precision DEFAULT NULL,
  p_commodities text[] DEFAULT NULL,
  p_grades public.grade_level[] DEFAULT NULL,
  p_min_price integer DEFAULT NULL,
  p_max_price integer DEFAULT NULL
)
RETURNS TABLE (
  location_id uuid,
  seller_id uuid,
  seller_name text,
  farmer_group text,
  is_verified boolean,
  location_label text,
  regency text,
  district text,
  lng double precision,
  lat double precision,
  best_grade public.grade_level,
  active_lot_count integer,
  min_price_per_kg integer,
  distance_km double precision,
  has_fresh_lot boolean,
  lots jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  WITH user_origin AS (
    SELECT
      CASE
        WHEN p_user_lng IS NOT NULL AND p_user_lat IS NOT NULL
          THEN ST_SetSRID(ST_MakePoint(p_user_lng, p_user_lat), 4326)::geography
        ELSE NULL
      END AS geog
  ),
  filtered_lots AS (
    SELECT
      l.id AS lot_id,
      l.code,
      l.farmer_id,
      l.location_id,
      l.current_grade,
      l.available_weight_kg,
      l.final_price_per_kg,
      l.remaining_fresh_hours,
      l.harvested_at,
      l.published_at,
      c.slug AS commodity_slug,
      c.name AS commodity_name,
      loc.label AS location_label,
      loc.regency,
      loc.district,
      loc.point,
      p.full_name AS seller_name,
      p.farmer_group,
      (p.verification_status = 'verified') AS is_verified,
      (
        SELECT lp.storage_path
        FROM public.lot_photos lp
        WHERE lp.lot_id = l.id
        ORDER BY lp.is_primary DESC, lp.created_at ASC
        LIMIT 1
      ) AS primary_photo_path
    FROM public.lots l
    INNER JOIN public.locations loc ON loc.id = l.location_id
    INNER JOIN public.commodities c ON c.id = l.commodity_id
    INNER JOIN public.profiles p ON p.id = l.farmer_id
    CROSS JOIN user_origin uo
    WHERE l.status = 'published'
      AND l.available_weight_kg > 0
      AND l.current_grade IS NOT NULL
      AND l.final_price_per_kg IS NOT NULL
      AND ST_Intersects(
        loc.point::geometry,
        ST_MakeEnvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)
      )
      AND (
        uo.geog IS NULL
        OR p_radius_km IS NULL
        OR ST_DWithin(loc.point, uo.geog, p_radius_km * 1000.0)
      )
      AND (
        p_commodities IS NULL
        OR cardinality(p_commodities) = 0
        OR c.slug = ANY(p_commodities)
      )
      AND (
        p_grades IS NULL
        OR cardinality(p_grades) = 0
        OR l.current_grade = ANY(p_grades)
      )
      AND (p_min_price IS NULL OR l.final_price_per_kg >= p_min_price)
      AND (p_max_price IS NULL OR l.final_price_per_kg <= p_max_price)
  )
  SELECT
    fl.location_id,
    fl.farmer_id AS seller_id,
    fl.seller_name,
    fl.farmer_group,
    fl.is_verified,
    fl.location_label,
    fl.regency,
    fl.district,
    ST_X(fl.point::geometry) AS lng,
    ST_Y(fl.point::geometry) AS lat,
    MIN(fl.current_grade) AS best_grade,
    COUNT(*)::integer AS active_lot_count,
    MIN(fl.final_price_per_kg)::integer AS min_price_per_kg,
    CASE
      WHEN uo.geog IS NOT NULL
        THEN ROUND((ST_Distance(fl.point, uo.geog) / 1000.0)::numeric, 2)::double precision
      ELSE NULL
    END AS distance_km,
    BOOL_OR(fl.published_at >= (now() - interval '6 hours')) AS has_fresh_lot,
    JSONB_AGG(
      JSONB_BUILD_OBJECT(
        'id', fl.lot_id,
        'code', fl.code,
        'commoditySlug', fl.commodity_slug,
        'commodityName', fl.commodity_name,
        'grade', fl.current_grade,
        'availableWeightKg', fl.available_weight_kg,
        'finalPricePerKg', fl.final_price_per_kg,
        'remainingFreshHours', fl.remaining_fresh_hours,
        'primaryPhotoUrl', fl.primary_photo_path,
        'harvestedAt', fl.harvested_at
      )
      ORDER BY fl.current_grade ASC, fl.final_price_per_kg ASC
    ) AS lots
  FROM filtered_lots fl
  CROSS JOIN user_origin uo
  GROUP BY
    fl.location_id,
    fl.farmer_id,
    fl.seller_name,
    fl.farmer_group,
    fl.is_verified,
    fl.location_label,
    fl.regency,
    fl.district,
    fl.point,
    uo.geog;
$$;

-- Mengunci baris lot dengan FOR UPDATE untuk mencegah overselling saat dua pembeli memesan bersamaan.
CREATE OR REPLACE FUNCTION public.reserve_lot_stock(
  p_lot_id uuid,
  p_quantity_kg numeric,
  p_buyer_note text DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  order_code text,
  total_amount integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_buyer_id uuid;
  v_lot public.lots%ROWTYPE;
  v_new_available numeric(10, 2);
  v_total_amount integer;
  v_order_code text;
  v_order_id uuid;
BEGIN
  v_buyer_id := auth.uid();
  IF v_buyer_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan untuk membuat pesanan.';
  END IF;

  IF p_quantity_kg IS NULL OR p_quantity_kg <= 0 THEN
    RAISE EXCEPTION 'Jumlah pesanan harus lebih dari 0 kg.';
  END IF;

  SELECT *
  INTO v_lot
  FROM public.lots
  WHERE id = p_lot_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot tidak ditemukan.';
  END IF;

  IF v_lot.farmer_id = v_buyer_id THEN
    RAISE EXCEPTION 'Anda tidak dapat memesan lot panen milik sendiri.';
  END IF;

  IF v_lot.status <> 'published' THEN
    RAISE EXCEPTION 'Lot tidak lagi tersedia untuk dipesan.';
  END IF;

  IF v_lot.final_price_per_kg IS NULL THEN
    RAISE EXCEPTION 'Harga lot belum ditetapkan.';
  END IF;

  IF v_lot.available_weight_kg < p_quantity_kg THEN
    RAISE EXCEPTION 'Stok lot tidak mencukupi (tersisa % kg).', v_lot.available_weight_kg;
  END IF;

  v_new_available := v_lot.available_weight_kg - p_quantity_kg;
  v_total_amount := GREATEST(1, ROUND(p_quantity_kg * v_lot.final_price_per_kg)::integer);
  v_order_code := 'ORD-' || to_char(now(), 'YYMMDD') || '-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 6));

  UPDATE public.lots
  SET
    available_weight_kg = v_new_available,
    status = CASE WHEN v_new_available = 0 THEN 'ordered'::public.lot_status ELSE status END
  WHERE id = v_lot.id;

  INSERT INTO public.orders (
    order_code,
    lot_id,
    buyer_id,
    farmer_id,
    quantity_kg,
    unit_price_per_kg,
    total_amount,
    buyer_note,
    status
  )
  VALUES (
    v_order_code,
    v_lot.id,
    v_buyer_id,
    v_lot.farmer_id,
    p_quantity_kg,
    v_lot.final_price_per_kg,
    v_total_amount,
    NULLIF(TRIM(p_buyer_note), ''),
    'pending_farmer'
  )
  RETURNING id INTO v_order_id;

  RETURN QUERY SELECT v_order_id, v_order_code, v_total_amount;
END;
$$;

-- Mengembalikan stok lot secara atomik saat pesanan ditolak petani, dibatalkan, atau melewati batas bayar.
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

  IF v_order.status NOT IN ('pending_farmer', 'pending_payment') THEN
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

GRANT EXECUTE ON FUNCTION public.get_map_seller_markers(
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  text[],
  public.grade_level[],
  integer,
  integer
) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_lot_stock(uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_lot_stock(uuid) TO authenticated;
