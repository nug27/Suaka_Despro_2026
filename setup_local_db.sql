-- Extension untuk generate UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. POSKO
CREATE TABLE IF NOT EXISTS public.posko (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  camp_id character varying NOT NULL,
  camp_address text NOT NULL,
  staff_coordinator_id uuid,
  hotline character varying,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT posko_pkey PRIMARY KEY (id)
);

-- 2. POSKO STAFF
CREATE TABLE IF NOT EXISTS public.posko_staff (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  full_name character varying NOT NULL,
  role character varying NOT NULL CHECK (role::text = ANY (ARRAY['admin'::character varying, 'nakes'::character varying]::text[])),
  contact_number character varying,
  created_at timestamp with time zone DEFAULT now(),
  email character varying UNIQUE,
  auth_user_id uuid,
  current_address text,
  posko_id uuid,
  password_hash text,
  CONSTRAINT posko_staff_pkey PRIMARY KEY (id),
  CONSTRAINT posko_staff_posko_id_fkey FOREIGN KEY (posko_id) REFERENCES public.posko(id) ON DELETE SET NULL
);

-- Tambah FK posko koordinator setelah posko_staff dibuat
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_posko_koordinator'
  ) THEN
    ALTER TABLE public.posko
    ADD CONSTRAINT fk_posko_koordinator FOREIGN KEY (staff_coordinator_id) REFERENCES public.posko_staff(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. SURVIVORS
CREATE TABLE IF NOT EXISTS public.survivors (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  full_name character varying NOT NULL,
  camp_location character varying NOT NULL,
  assigned_staff_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  gender character varying CHECK (gender::text = ANY (ARRAY['L'::character varying, 'P'::character varying]::text[])),
  date_of_birth date,
  current_address text,
  posko_id uuid,
  emergency_contact_name character varying,
  emergency_contact_relation character varying CHECK (emergency_contact_relation::text = ANY (ARRAY['orang_tua'::character varying, 'saudara_kandung'::character varying, 'kerabat'::character varying, 'teman'::character varying, 'lainnya'::character varying]::text[])),
  emergency_contact_phone character varying,
  CONSTRAINT survivors_pkey PRIMARY KEY (id),
  CONSTRAINT survivors_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES public.posko_staff(id) ON DELETE SET NULL,
  CONSTRAINT survivors_posko_id_fkey FOREIGN KEY (posko_id) REFERENCES public.posko(id) ON DELETE SET NULL
);

-- 4. DEVICES
CREATE TABLE IF NOT EXISTS public.devices (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  mac_address character varying NOT NULL UNIQUE,
  survivor_id uuid,
  battery_percentage integer CHECK (battery_percentage >= 0 AND battery_percentage <= 100),
  is_online boolean DEFAULT false,
  last_sync timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  current_status character varying DEFAULT 'offline'::character varying CHECK (current_status::text = ANY (ARRAY['offline'::character varying, 'calibrating'::character varying, 'running'::character varying, 'error_contact'::character varying]::text[])),
  posko_id uuid,
  CONSTRAINT devices_pkey PRIMARY KEY (id),
  CONSTRAINT devices_survivor_id_fkey FOREIGN KEY (survivor_id) REFERENCES public.survivors(id) ON DELETE SET NULL,
  CONSTRAINT devices_posko_id_fkey FOREIGN KEY (posko_id) REFERENCES public.posko(id) ON DELETE SET NULL
);

-- 5. TELEMETRY LOGS
CREATE TABLE IF NOT EXISTS public.telemetry_logs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  device_id uuid NOT NULL,
  recorded_at timestamp with time zone NOT NULL,
  avg_hr_bpm numeric,
  avg_eda_us numeric,
  avg_temp_c numeric,
  stress_prediction integer CHECK (stress_prediction = ANY (ARRAY[0, 1])),
  synced_to_cloud_at timestamp with time zone DEFAULT now(),
  model_version character varying DEFAULT 'v1.0'::character varying,
  CONSTRAINT telemetry_logs_pkey PRIMARY KEY (id),
  CONSTRAINT telemetry_logs_device_id_fkey FOREIGN KEY (device_id) REFERENCES public.devices(id) ON DELETE CASCADE
);

-- 6. HAPTIC EVENTS
CREATE TABLE IF NOT EXISTS public.haptic_events (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  triggered_at timestamp with time zone NOT NULL,
  cooldown_applied boolean DEFAULT true,
  synced_to_cloud_at timestamp with time zone DEFAULT now(),
  telemetry_log_id uuid NOT NULL UNIQUE,
  CONSTRAINT haptic_events_pkey PRIMARY KEY (id),
  CONSTRAINT haptic_events_telemetry_log_id_fkey FOREIGN KEY (telemetry_log_id) REFERENCES public.telemetry_logs(id) ON DELETE CASCADE
);

-- DUMMY DATA AGAR FOREIGN KEY SESUAI DENGAN main.cpp
INSERT INTO public.posko (id, camp_id, camp_address)
VALUES ('a1000000-0000-0000-0000-000000000001', 'POSKO-01', 'Jl. Posko Utama No. 1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.posko_staff (id, full_name, role, posko_id)
VALUES ('b1000000-0000-0000-0000-000000000002', 'Siti Rahayu', 'nakes', 'a1000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.survivors (id, full_name, camp_location, posko_id, assigned_staff_id, gender)
VALUES ('c1000000-0000-0000-0000-000000000001', 'Ahmad Fauzi', 'POSKO-01', 'a1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 'L')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.devices (id, mac_address, survivor_id, posko_id)
VALUES ('d1000000-0000-0000-0000-000000000001', 'AA:BB:CC:DD:EE:01', 'c1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;
