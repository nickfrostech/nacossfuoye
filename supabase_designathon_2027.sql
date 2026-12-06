-- =============================================================================
-- NACOSS FUOYE — New Year Designathon 2027 (Supabase Schema & Storage Pipeline)
-- Run this once in the Supabase SQL Editor.
-- =============================================================================

-- 1. Registered Participants Table (Import Matric / JAMB Reg Numbers from Google Sheet)
CREATE TABLE IF NOT EXISTS public.designathon_registrations (
  matric_number text NOT NULL,
  full_name text NULL,
  email text NULL,
  level text NULL,
  whatsapp text NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT designathon_registrations_pkey PRIMARY KEY (matric_number)
) TABLESPACE pg_default;

-- Normalize matric_number to trimmed uppercase automatically on insert/update
CREATE OR REPLACE FUNCTION public.normalize_designathon_reg_matric()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.matric_number := upper(trim(NEW.matric_number));
  IF NEW.email IS NOT NULL THEN
    NEW.email := lower(trim(NEW.email));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_designathon_reg_matric ON public.designathon_registrations;
CREATE TRIGGER trg_normalize_designathon_reg_matric
BEFORE INSERT OR UPDATE ON public.designathon_registrations
FOR EACH ROW EXECUTE FUNCTION public.normalize_designathon_reg_matric();

ALTER TABLE public.designathon_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert designathon registration" ON public.designathon_registrations;
CREATE POLICY "Public can insert designathon registration" ON public.designathon_registrations
FOR INSERT TO anon, authenticated
WITH CHECK (
  length(trim(matric_number)) >= 4
  AND now() <= '2026-12-27 23:59:59+01'::timestamptz
);

DROP POLICY IF EXISTS "Executives can manage designathon registrations" ON public.designathon_registrations;
CREATE POLICY "Executives can manage designathon registrations" ON public.designathon_registrations
FOR ALL TO authenticated
USING (
  public.get_user_role() NOT IN ('src', 'elecom') AND public.get_user_role() IS NOT NULL
);

-- 2. Design Submissions Table (Strictly 1 submission per registered Matric/JAMB & Email)
CREATE TABLE IF NOT EXISTS public.designathon_submissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  reference_code text NOT NULL,
  matric_number text NOT NULL,
  full_name text NOT NULL,
  level text NOT NULL,
  email text NOT NULL,
  whatsapp text NULL,
  tools_used text[] NOT NULL DEFAULT '{}',
  concept text NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NULL,
  originality_confirmed boolean NOT NULL DEFAULT false,
  rules_agreed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending',
  is_shortlisted boolean NOT NULL DEFAULT false,
  judge_score numeric NULL,
  public_score numeric NULL,
  CONSTRAINT designathon_submissions_pkey PRIMARY KEY (id),
  CONSTRAINT designathon_submissions_reference_unique UNIQUE (reference_code),
  CONSTRAINT designathon_submissions_matric_unique UNIQUE (matric_number),
  CONSTRAINT designathon_submissions_email_unique UNIQUE (email),
  CONSTRAINT designathon_submissions_registered_fkey
    FOREIGN KEY (matric_number)
    REFERENCES public.designathon_registrations (matric_number)
    ON UPDATE CASCADE
) TABLESPACE pg_default;

CREATE OR REPLACE FUNCTION public.normalize_designathon_submission()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.matric_number := upper(trim(NEW.matric_number));
  NEW.reference_code := upper(trim(COALESCE(NULLIF(NEW.reference_code, ''), NEW.matric_number)));
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_designathon_submission ON public.designathon_submissions;
CREATE TRIGGER trg_normalize_designathon_submission
BEFORE INSERT OR UPDATE ON public.designathon_submissions
FOR EACH ROW EXECUTE FUNCTION public.normalize_designathon_submission();

ALTER TABLE public.designathon_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Registered participants can submit design" ON public.designathon_submissions;
CREATE POLICY "Registered participants can submit design" ON public.designathon_submissions
FOR INSERT TO anon, authenticated
WITH CHECK (
  originality_confirmed = true
  AND rules_agreed = true
  AND length(trim(matric_number)) >= 4
  AND length(trim(file_path)) > 0
  AND now() <= '2026-12-27 23:59:59+01'::timestamptz
);

DROP POLICY IF EXISTS "Executives can manage designathon submissions" ON public.designathon_submissions;
CREATE POLICY "Executives can manage designathon submissions" ON public.designathon_submissions
FOR ALL TO authenticated
USING (
  public.get_user_role() NOT IN ('src', 'elecom') AND public.get_user_role() IS NOT NULL
);

-- 3. Privacy-Safe Pre-Upload Eligibility Check RPC
-- Returns ONLY { registered, already_submitted } without exposing any student PII.
CREATE OR REPLACE FUNCTION public.check_designathon_eligibility(p_matric text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_matric text := upper(trim(COALESCE(p_matric, '')));
  v_registered boolean := false;
  v_submitted boolean := false;
BEGIN
  IF v_matric = '' THEN
    RETURN jsonb_build_object('registered', false, 'already_submitted', false);
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.designathon_registrations
    WHERE matric_number = v_matric
  ) INTO v_registered;

  SELECT EXISTS (
    SELECT 1 FROM public.designathon_submissions
    WHERE matric_number = v_matric
  ) INTO v_submitted;

  RETURN jsonb_build_object(
    'registered', v_registered,
    'already_submitted', v_submitted
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_designathon_eligibility(text) TO anon, authenticated;

-- 4. Private Storage Bucket for 20 MB PNG / JPG Design Uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'designathon-submissions',
  'designathon-submissions',
  false,
  20971520, -- 20 MB
  ARRAY['image/png', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can upload designathon files" ON storage.objects;
CREATE POLICY "Public can upload designathon files" ON storage.objects
FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'designathon-submissions'
  AND name LIKE 'designathon-2027/%'
  AND now() <= '2026-12-27 23:59:59+01'::timestamptz
);

DROP POLICY IF EXISTS "Executives can manage designathon files" ON storage.objects;
CREATE POLICY "Executives can manage designathon files" ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'designathon-submissions'
  AND public.get_user_role() NOT IN ('src', 'elecom')
  AND public.get_user_role() IS NOT NULL
);

