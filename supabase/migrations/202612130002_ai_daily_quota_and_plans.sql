-- Migration 012: Kuota penilaian AI harian (gratis 5/hari, reset 00.00 WIB) dan paket langganan 30 hari.
-- Kolom lama profiles.ai_quota_monthly / ai_quota_used dibiarkan, tidak dipakai lagi oleh aplikasi.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ai_plan_id') THEN
    CREATE TYPE public.ai_plan_id AS ENUM ('starter', 'pro', 'business');
  END IF;
END
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ai_daily_used integer NOT NULL DEFAULT 0 CHECK (ai_daily_used >= 0),
  ADD COLUMN IF NOT EXISTS ai_daily_date date;

CREATE TABLE IF NOT EXISTS public.ai_plan_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan public.ai_plan_id NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  daily_limit integer NOT NULL CHECK (daily_limit > 0),
  status public.payment_status NOT NULL DEFAULT 'pending',
  provider text NOT NULL,
  external_reference text NOT NULL UNIQUE,
  payment_url text,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  raw_webhook_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_plan_subscriptions_profile
  ON public.ai_plan_subscriptions (profile_id, period_end DESC);

-- Client hanya boleh membaca; penulisan lewat server (service_role).
ALTER TABLE public.ai_plan_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ai_plan_subscriptions_select_own_or_admin" ON public.ai_plan_subscriptions;
CREATE POLICY "ai_plan_subscriptions_select_own_or_admin"
  ON public.ai_plan_subscriptions FOR SELECT
  USING (profile_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

-- Kolom kuota harian ikut dilindungi dari UPDATE langsung oleh user.
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- consume_ai_quota menandai transaksinya sendiri agar boleh mengubah penghitung harian.
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.ai_quota_monthly IS DISTINCT FROM OLD.ai_quota_monthly
       OR NEW.ai_quota_used IS DISTINCT FROM OLD.ai_quota_used
       OR (
         (NEW.ai_daily_used IS DISTINCT FROM OLD.ai_daily_used
           OR NEW.ai_daily_date IS DISTINCT FROM OLD.ai_daily_date)
         AND current_setting('sintas.quota_write', true) IS DISTINCT FROM 'on'
       ) THEN
      RAISE EXCEPTION 'Anda tidak diizinkan mengubah kolom hak istimewa profil.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_ai_quota_status()
RETURNS TABLE (
  daily_limit integer,
  used_today integer,
  active_plan public.ai_plan_id,
  plan_ends_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH active AS (
    SELECT s.plan, s.daily_limit, s.period_end
    FROM public.ai_plan_subscriptions s
    WHERE s.profile_id = auth.uid()
      AND s.status = 'paid'
      AND now() >= s.period_start
      AND now() < s.period_end
    ORDER BY s.daily_limit DESC, s.period_end DESC
    LIMIT 1
  )
  SELECT
    COALESCE((SELECT a.daily_limit FROM active a), 5),
    CASE
      WHEN p.ai_daily_date = (now() AT TIME ZONE 'Asia/Jakarta')::date THEN p.ai_daily_used
      ELSE 0
    END,
    (SELECT a.plan FROM active a),
    -- Perpanjangan paket yang sama menambah masa aktif di belakang periode berjalan.
    (
      SELECT MAX(s.period_end)
      FROM public.ai_plan_subscriptions s
      WHERE s.profile_id = p.id AND s.status = 'paid' AND s.plan = (SELECT a.plan FROM active a)
    )
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

-- Memakai 1 kuota secara atomik. Mengembalikan sisa kuota, atau -1 bila kuota hari ini sudah habis.
CREATE OR REPLACE FUNCTION public.consume_ai_quota()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_limit integer;
  v_used integer;
BEGIN
  SELECT q.daily_limit INTO v_limit FROM public.get_ai_quota_status() q;
  IF v_limit IS NULL THEN
    RETURN -1;
  END IF;

  PERFORM set_config('sintas.quota_write', 'on', true);
  UPDATE public.profiles
  SET ai_daily_used = CASE WHEN ai_daily_date = v_today THEN ai_daily_used + 1 ELSE 1 END,
      ai_daily_date = v_today
  WHERE id = auth.uid()
    AND (ai_daily_date IS DISTINCT FROM v_today OR ai_daily_used < v_limit)
  RETURNING ai_daily_used INTO v_used;
  PERFORM set_config('sintas.quota_write', 'off', true);

  RETURN CASE WHEN v_used IS NULL THEN -1 ELSE v_limit - v_used END;
END;
$$;

-- Mengembalikan kuota saat layanan AI gagal. Hanya server: bila terbuka untuk user, kuota bisa direset sendiri.
CREATE OR REPLACE FUNCTION public.refund_ai_quota(p_profile_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.profiles
  SET ai_daily_used = GREATEST(ai_daily_used - 1, 0)
  WHERE id = p_profile_id
    AND ai_daily_date = (now() AT TIME ZONE 'Asia/Jakarta')::date;
$$;

REVOKE ALL ON FUNCTION public.get_ai_quota_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consume_ai_quota() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.refund_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ai_quota_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota() TO authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_quota(uuid) TO service_role;
