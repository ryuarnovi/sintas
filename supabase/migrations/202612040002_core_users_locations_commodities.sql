-- Migration 002: Tabel inti profiles, profile_contacts (PII terpisah), locations (PostGIS), commodities, dan trigger auth.

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'buyer',
  full_name text NOT NULL DEFAULT '',
  farmer_group text,
  buyer_segment text,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  ai_quota_monthly integer NOT NULL DEFAULT 30 CHECK (ai_quota_monthly >= 0),
  ai_quota_used integer NOT NULL DEFAULT 0 CHECK (ai_quota_used >= 0),
  avatar_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.profile_contacts (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone text,
  whatsapp_number text,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profile_contacts_updated_at
  BEFORE UPDATE ON public.profile_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text NOT NULL,
  point geography(Point, 4326) NOT NULL,
  regency text NOT NULL,
  district text,
  address_note text,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_locations_owner_id ON public.locations (owner_id);
CREATE INDEX IF NOT EXISTS idx_locations_point_gist ON public.locations USING GIST (point);

CREATE TABLE IF NOT EXISTS public.commodities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  default_floor_cost_per_kg integer NOT NULL CHECK (default_floor_cost_per_kg >= 0),
  default_delivery_per_kg integer NOT NULL CHECK (default_delivery_per_kg >= 0),
  shelf_life_hours jsonb NOT NULL,
  grading_rubric jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_commodities_updated_at
  BEFORE UPDATE ON public.commodities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Sinkronisasi otomatis user baru dari auth.users ke profiles & profile_contacts; mencegah self-assign role admin.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role text;
  safe_role public.user_role;
BEGIN
  requested_role := COALESCE(NEW.raw_user_meta_data ->> 'role', 'buyer');
  IF requested_role = 'farmer' THEN
    safe_role := 'farmer';
  ELSE
    safe_role := 'buyer';
  END IF;

  INSERT INTO public.profiles (
    id,
    role,
    full_name,
    farmer_group,
    buyer_segment
  )
  VALUES (
    NEW.id,
    safe_role,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'Pengguna'), '@', 1)),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'farmer_group'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'buyer_segment'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profile_contacts (
    profile_id,
    phone,
    whatsapp_number
  )
  VALUES (
    NEW.id,
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '')
  )
  ON CONFLICT (profile_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
