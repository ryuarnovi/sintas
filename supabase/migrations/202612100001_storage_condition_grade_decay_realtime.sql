-- Migration 006: Kondisi penyimpanan pascapanen (storage_condition), jadwal tangga harga lintas grade (grade_price_schedule),
-- fungsi degradasi grade & harga otomatis (process_lot_grade_decay), dan publikasi Supabase Realtime pada public.lots.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    INNER JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'storage_condition' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.storage_condition AS ENUM (
      'cold_storage',
      'shaded_room',
      'open_heat'
    );
  END IF;
END
$$;

ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS storage_condition public.storage_condition NOT NULL DEFAULT 'shaded_room',
  ADD COLUMN IF NOT EXISTS grade_price_schedule jsonb,
  ADD COLUMN IF NOT EXISTS next_grade_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_price_agreed_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_grade_updated_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_lots_next_grade_decay
  ON public.lots (next_grade_at)
  WHERE status = 'published' AND next_grade_at IS NOT NULL;

-- Backfill lot tayang yang belum memiliki grade_price_schedule & next_grade_at (termasuk seed data demo)
-- agar tangga harga proporsional A-D dan jadwal transisi langsung aktif.
WITH base_calc AS (
  SELECT
    l.id,
    l.current_grade,
    l.final_price_per_kg,
    l.remaining_fresh_hours,
    CASE l.current_grade
      WHEN 'A' THEN l.final_price_per_kg::numeric / 1.00
      WHEN 'B' THEN l.final_price_per_kg::numeric / 0.74
      WHEN 'C' THEN l.final_price_per_kg::numeric / 0.36
      WHEN 'D' THEN l.final_price_per_kg::numeric / 0.16
      ELSE l.final_price_per_kg::numeric
    END AS base_grade_a_price
  FROM public.lots l
  WHERE l.final_price_per_kg IS NOT NULL
    AND l.current_grade IS NOT NULL
    AND l.grade_price_schedule IS NULL
)
UPDATE public.lots l
SET
  grade_price_schedule = JSONB_BUILD_OBJECT(
    'A', CASE WHEN bc.current_grade = 'A' THEN bc.final_price_per_kg ELSE GREATEST(100, (ROUND((bc.base_grade_a_price * 1.00) / 50.0) * 50)::integer) END,
    'B', CASE WHEN bc.current_grade = 'B' THEN bc.final_price_per_kg ELSE GREATEST(100, (ROUND((bc.base_grade_a_price * 0.74) / 50.0) * 50)::integer) END,
    'C', CASE WHEN bc.current_grade = 'C' THEN bc.final_price_per_kg ELSE GREATEST(100, (ROUND((bc.base_grade_a_price * 0.36) / 50.0) * 50)::integer) END,
    'D', CASE WHEN bc.current_grade = 'D' THEN bc.final_price_per_kg ELSE GREATEST(100, (ROUND((bc.base_grade_a_price * 0.16) / 50.0) * 50)::integer) END
  ),
  next_grade_at = COALESCE(
    l.next_grade_at,
    CASE
      WHEN l.status = 'published'
        THEN now() + make_interval(hours => GREATEST(1, COALESCE(bc.remaining_fresh_hours, 12)))
      ELSE NULL
    END
  ),
  auto_price_agreed_at = COALESCE(l.auto_price_agreed_at, l.published_at, now())
FROM base_calc bc
WHERE l.id = bc.id;

-- Memproses penurunan grade satu tingkat (A->B->C->D->expired) dan penyesuaian harga otomatis
-- berdasarkan grade_price_schedule serta faktor storage_condition saat next_grade_at terlewati.
CREATE OR REPLACE FUNCTION public.process_lot_grade_decay()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
  v_next_grade public.grade_level;
  v_storage_mult numeric;
  v_base_hours numeric;
  v_fresh_hours integer;
  v_next_price integer;
  v_fallback_mult numeric;
  v_updated_count integer := 0;
BEGIN
  FOR rec IN
    SELECT
      l.id,
      l.current_grade,
      l.final_price_per_kg,
      l.storage_condition,
      l.grade_price_schedule,
      c.shelf_life_hours
    FROM public.lots l
    INNER JOIN public.commodities c ON c.id = l.commodity_id
    WHERE l.status = 'published'
      AND l.next_grade_at IS NOT NULL
      AND l.next_grade_at <= now()
    FOR UPDATE OF l SKIP LOCKED
  LOOP
    IF rec.current_grade IS NULL OR rec.current_grade = 'D' THEN
      UPDATE public.lots
      SET
        status = 'expired',
        remaining_fresh_hours = 0,
        next_grade_at = NULL,
        expires_at = now(),
        last_grade_updated_at = now()
      WHERE id = rec.id;

      v_updated_count := v_updated_count + 1;
      CONTINUE;
    END IF;

    v_next_grade := CASE rec.current_grade
      WHEN 'A' THEN 'B'::public.grade_level
      WHEN 'B' THEN 'C'::public.grade_level
      ELSE 'D'::public.grade_level
    END;

    v_storage_mult := CASE rec.storage_condition
      WHEN 'cold_storage' THEN 1.40
      WHEN 'open_heat' THEN 0.65
      ELSE 1.00
    END;

    v_base_hours := COALESCE(
      NULLIF(rec.shelf_life_hours ->> v_next_grade::text, '')::numeric,
      CASE v_next_grade
        WHEN 'B' THEN 18
        WHEN 'C' THEN 8
        ELSE 2
      END
    );
    v_fresh_hours := GREATEST(1, ROUND(v_base_hours * v_storage_mult)::integer);

    v_fallback_mult := CASE rec.current_grade
      WHEN 'A' THEN 0.74 / 1.00
      WHEN 'B' THEN 0.36 / 0.74
      ELSE 0.16 / 0.36
    END;

    v_next_price := COALESCE(
      NULLIF(rec.grade_price_schedule ->> v_next_grade::text, '')::integer,
      GREATEST(
        100,
        (ROUND((COALESCE(rec.final_price_per_kg, 1000) * v_fallback_mult) / 50.0) * 50)::integer
      )
    );

    UPDATE public.lots
    SET
      current_grade = v_next_grade,
      final_price_per_kg = GREATEST(100, v_next_price),
      remaining_fresh_hours = v_fresh_hours,
      next_grade_at = now() + make_interval(hours => v_fresh_hours),
      expires_at = now() + make_interval(hours => v_fresh_hours),
      last_grade_updated_at = now()
    WHERE id = rec.id;

    v_updated_count := v_updated_count + 1;
  END LOOP;

  RETURN v_updated_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.process_lot_grade_decay() TO anon, authenticated, service_role;

-- Daftarkan public.lots ke publikasi Supabase Realtime secara idempoten.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'lots'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.lots;
    END IF;
  END IF;
END
$$;

-- Jadwalkan pg_cron setiap 15 menit bila ekstensi pg_cron tersedia di proyek Supabase.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'sintas-lot-grade-decay',
      '*/15 * * * *',
      $cron$SELECT public.process_lot_grade_decay();$cron$
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END
$$;
