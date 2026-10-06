ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS per_user_limit integer NOT NULL DEFAULT 1;

CREATE TABLE public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  question text NOT NULL CHECK (char_length(question) <= 1000),
  options jsonb NOT NULL,
  correct_index integer NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO authenticated;
GRANT ALL ON public.quiz_questions TO service_role;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage quiz questions" ON public.quiz_questions FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));

CREATE TABLE public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  score_percent integer NOT NULL,
  correct_count integer NOT NULL,
  total_count integer NOT NULL,
  passed boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own attempts" ON public.quiz_attempts FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.has_role(auth.uid(), 'admin'));

CREATE TABLE public.certificate_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) <= 120),
  phone text NOT NULL CHECK (char_length(phone) <= 30),
  address text NOT NULL CHECK (char_length(address) <= 500),
  city text NOT NULL CHECK (char_length(city) <= 80),
  amount numeric NOT NULL DEFAULT 1500,
  payment_method_name text,
  transaction_id text,
  proof_url text,
  status text NOT NULL DEFAULT 'pending',
  admin_message text,
  certificate_no text UNIQUE,
  score_percent integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);
GRANT SELECT, INSERT, UPDATE ON public.certificate_requests TO authenticated;
GRANT ALL ON public.certificate_requests TO service_role;
ALTER TABLE public.certificate_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own certificate requests" ON public.certificate_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.has_role(auth.uid(), 'admin'));
CREATE POLICY "Passed students request certificate" ON public.certificate_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending'
    AND EXISTS (SELECT 1 FROM public.quiz_attempts a WHERE a.user_id = auth.uid() AND a.course_id = certificate_requests.course_id AND a.passed));
CREATE POLICY "Users update own pending certificate requests" ON public.certificate_requests FOR UPDATE TO authenticated
  USING ((user_id = auth.uid() AND status IN ('pending','rejected')) OR private.has_role(auth.uid(), 'admin'))
  WITH CHECK ((user_id = auth.uid() AND status = 'pending') OR private.has_role(auth.uid(), 'admin'));

CREATE SEQUENCE IF NOT EXISTS public.certificate_seq START 1001;
CREATE OR REPLACE FUNCTION public.certificate_request_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN
    NEW.amount := 1500;
    IF TG_OP = 'UPDATE' THEN
      NEW.certificate_no := OLD.certificate_no;
      NEW.admin_message := OLD.admin_message;
    END IF;
    SELECT max(score_percent) INTO NEW.score_percent FROM public.quiz_attempts
      WHERE user_id = NEW.user_id AND course_id = NEW.course_id AND passed;
  END IF;
  IF NEW.status IN ('approved','delivered') AND NEW.certificate_no IS NULL THEN
    NEW.certificate_no := 'ASI-CERT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_seq')::text, 5, '0');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER trg_certificate_request_guard BEFORE INSERT OR UPDATE ON public.certificate_requests
  FOR EACH ROW EXECUTE FUNCTION public.certificate_request_guard();