CREATE SEQUENCE IF NOT EXISTS public.challan_seq START 1001;
GRANT USAGE ON SEQUENCE public.challan_seq TO authenticated, service_role;
ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS challan_no text UNIQUE,
  ADD COLUMN IF NOT EXISTS challan_issued_at timestamptz,
  ADD COLUMN IF NOT EXISTS challan_due_at timestamptz;

CREATE OR REPLACE FUNCTION public.assign_challan_no()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.challan_no IS NULL THEN
    NEW.challan_no := 'ASI-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.challan_seq')::text, 6, '0');
    NEW.challan_issued_at := now();
    NEW.challan_due_at := now() + interval '7 days';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_assign_challan_no ON public.enrollments;
CREATE TRIGGER trg_assign_challan_no BEFORE INSERT OR UPDATE ON public.enrollments
FOR EACH ROW EXECUTE FUNCTION public.assign_challan_no();

UPDATE public.enrollments SET challan_no = NULL WHERE challan_no IS NULL;