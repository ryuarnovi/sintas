-- Migration 011: Optimasi performa. Index sesuai pola query, predikat spasial RPC peta yang bisa memakai index,
-- policy RLS yang mengevaluasi auth sekali per query, dan jadwal penurunan grade lewat pg_cron.
-- Aman dijalankan ulang. Jalankan setelah migration 010 (202612120001).

-- 1. Index
CREATE INDEX IF NOT EXISTS idx_locations_point_geom_gist
  ON public.locations USING GIST ((point::geometry));

CREATE INDEX IF NOT EXISTS idx_lots_published_by_location
  ON public.lots (location_id, current_grade, final_price_per_kg)
  WHERE status = 'published' AND available_weight_kg > 0;

CREATE INDEX IF NOT EXISTS idx_lot_photos_primary
  ON public.lot_photos (lot_id, is_primary DESC, created_at);
DROP INDEX IF EXISTS public.idx_lot_photos_lot_id;

CREATE INDEX IF NOT EXISTS idx_orders_farmer_status
  ON public.orders (farmer_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);

-- Foreign key yang belum berindex (mempercepat join, filter RLS, dan cek integritas).
CREATE INDEX IF NOT EXISTS idx_lots_commodity_id ON public.lots (commodity_id);
CREATE INDEX IF NOT EXISTS idx_gradings_photo_id ON public.gradings (photo_id);
CREATE INDEX IF NOT EXISTS idx_gradings_admin_corrected_by ON public.gradings (admin_corrected_by);
CREATE INDEX IF NOT EXISTS idx_reference_prices_updated_by ON public.reference_prices (updated_by);
CREATE INDEX IF NOT EXISTS idx_inspections_order_id ON public.inspections (order_id);
CREATE INDEX IF NOT EXISTS idx_inspections_inspector_id ON public.inspections (inspector_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_id ON public.admin_audit_logs (admin_id);

-- 2. RPC peta (signature dan hasil sama; hanya predikat viewport yang berubah)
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
  p_max_price integer DEFAULT NULL,
  p_regency text DEFAULT NULL,
  p_search text DEFAULT NULL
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
  WITH params AS (
    SELECT
      NULLIF(BTRIM(p_regency), '') AS clean_regency,
      NULLIF(BTRIM(p_search), '') AS clean_search,
      CASE
        WHEN p_user_lng IS NOT NULL AND p_user_lat IS NOT NULL
          THEN ST_SetSRID(ST_MakePoint(p_user_lng, p_user_lat), 4326)::geography
        ELSE NULL
      END AS user_geog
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
    CROSS JOIN params pm
    WHERE l.status = 'published'
      AND l.available_weight_kg > 0
      AND l.current_grade IS NOT NULL
      AND l.final_price_per_kg IS NOT NULL
      -- Saat user mencari nama petani, memilih daerah, atau menyaring radius GPS, cari di seluruh database tanpa dipotong viewport.
      -- Satu predikat tanpa OR agar index GiST (point::geometry) bisa dipakai;
      -- pencarian global memakai envelope seluruh dunia.
      AND ST_Intersects(
        loc.point::geometry,
        CASE
          WHEN NULLIF(BTRIM(p_search), '') IS NOT NULL
            OR NULLIF(BTRIM(p_regency), '') IS NOT NULL
            OR (p_user_lng IS NOT NULL AND p_user_lat IS NOT NULL AND p_radius_km IS NOT NULL)
          THEN ST_MakeEnvelope(-180, -90, 180, 90, 4326)
          ELSE ST_MakeEnvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)
        END
      )
      AND (
        pm.user_geog IS NULL
        OR p_radius_km IS NULL
        OR ST_DWithin(loc.point, pm.user_geog, p_radius_km * 1000.0)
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
      AND (
        pm.clean_regency IS NULL
        OR LOWER(loc.regency) = LOWER(pm.clean_regency)
      )
      AND (
        pm.clean_search IS NULL
        OR p.full_name ILIKE '%' || pm.clean_search || '%'
        OR COALESCE(p.farmer_group, '') ILIKE '%' || pm.clean_search || '%'
        OR loc.label ILIKE '%' || pm.clean_search || '%'
        OR loc.regency ILIKE '%' || pm.clean_search || '%'
        OR COALESCE(loc.district, '') ILIKE '%' || pm.clean_search || '%'
      )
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
      WHEN pm.user_geog IS NOT NULL
        THEN ROUND((ST_Distance(fl.point, pm.user_geog) / 1000.0)::numeric, 2)::double precision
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
  CROSS JOIN params pm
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
    pm.user_geog;
$$;

-- 3. RLS: bungkus auth.uid(), auth.role(), dan is_admin() dengan (SELECT ...) agar dihitung sekali per query,
-- bukan per baris. Logika policy tidak berubah.
DO $rls$
DECLARE
  pol record;
  new_qual text;
  new_check text;

  stmt text;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
  LOOP
    new_qual := pol.qual;
    new_check := pol.with_check;

    -- Kembalikan bentuk yang sudah terbungkus lebih dulu agar blok ini idempoten.
    new_qual := regexp_replace(new_qual, '\( SELECT ((auth\.(uid|role)|(public\.)?is_admin)\(\)) AS [a-z_]+\)', '\1', 'g');
    new_check := regexp_replace(new_check, '\( SELECT ((auth\.(uid|role)|(public\.)?is_admin)\(\)) AS [a-z_]+\)', '\1', 'g');
    new_qual := regexp_replace(new_qual, '(auth\.(uid|role)|(public\.)?\mis_admin)\(\)', '(SELECT \1())', 'g');
    new_check := regexp_replace(new_check, '(auth\.(uid|role)|(public\.)?\mis_admin)\(\)', '(SELECT \1())', 'g');

    IF new_qual IS NOT DISTINCT FROM pol.qual AND new_check IS NOT DISTINCT FROM pol.with_check THEN
      CONTINUE;
    END IF;

    stmt := format('ALTER POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    IF new_qual IS NOT NULL THEN
      stmt := stmt || format(' USING (%s)', new_qual);
    END IF;
    IF new_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK (%s)', new_check);
    END IF;
    EXECUTE stmt;
  END LOOP;
END
$rls$;

-- 4. Penurunan grade terjadwal (tiap 5 menit). Nama job sama dengan migration 006 sehingga jadwalnya diperbarui.
DO $cron_setup$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule(
    'sintas-lot-grade-decay',
    '*/5 * * * *',
    $job$SELECT public.process_lot_grade_decay();$job$
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron tidak tersedia: %', SQLERRM;
END
$cron_setup$;

ANALYZE public.lots;
ANALYZE public.locations;
ANALYZE public.lot_photos;
ANALYZE public.orders;
ANALYZE public.profiles;
