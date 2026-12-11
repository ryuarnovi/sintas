-- Migration 001: Aktifkan ekstensi PostGIS & definisikan tipe ENUM domain SINTAS.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('farmer', 'buyer', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
    CREATE TYPE public.verification_status AS ENUM ('pending', 'verified', 'rejected');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'grade_level') THEN
    CREATE TYPE public.grade_level AS ENUM ('A', 'B', 'C', 'D');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'lot_status') THEN
    CREATE TYPE public.lot_status AS ENUM (
      'draft',
      'graded',
      'published',
      'ordered',
      'completed',
      'rejected',
      'expired'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM (
      'pending_farmer',
      'pending_payment',
      'paid',
      'accepted',
      'rejected',
      'cancelled'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE public.payment_status AS ENUM (
      'pending',
      'paid',
      'expired',
      'failed',
      'refunded'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'inspection_decision') THEN
    CREATE TYPE public.inspection_decision AS ENUM ('accepted', 'rejected');
  END IF;
END
$$;
