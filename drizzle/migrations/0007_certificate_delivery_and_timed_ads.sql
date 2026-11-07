ALTER TABLE public.ad_views ADD COLUMN IF NOT EXISTS ad_index integer;
ALTER TABLE public.ad_views ADD COLUMN IF NOT EXISTS watched_seconds integer NOT NULL DEFAULT 0;
ALTER TABLE public.ad_views ADD COLUMN IF NOT EXISTS last_tick_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.ad_views ADD CONSTRAINT ad_views_index_range CHECK (ad_index IS NULL OR ad_index BETWEEN 1 AND 20);
CREATE UNIQUE INDEX IF NOT EXISTS ad_views_completed_slot ON public.ad_views(user_id,course_id,ad_index) WHERE completed_at IS NOT NULL AND ad_index IS NOT NULL;
ALTER TABLE public.certificate_requests ADD COLUMN IF NOT EXISTS payment_timing text NOT NULL DEFAULT 'advance';
ALTER TABLE public.certificate_requests ADD CONSTRAINT certificate_payment_timing CHECK (payment_timing IN ('advance','cod'));
ALTER TABLE public.certificate_requests ALTER COLUMN amount SET DEFAULT 2000;
CREATE OR REPLACE FUNCTION public.certificate_request_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','private' AS $function$
DECLARE settings jsonb; delivery_fee numeric;
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin') THEN
    SELECT value::jsonb INTO settings FROM public.site_settings WHERE key = 'certificate_delivery';
    IF NOT COALESCE((settings->>'enabled')::boolean, false) THEN
      RAISE EXCEPTION 'Home delivery is coming soon.';
    END IF;
    delivery_fee := COALESCE((settings->>'fee')::numeric, 2000);
    IF delivery_fee < 0 OR delivery_fee > 1000000 THEN RAISE EXCEPTION 'Invalid delivery fee.'; END IF;
    NEW.amount := delivery_fee;
    IF TG_OP = 'UPDATE' THEN
      NEW.certificate_no := OLD.certificate_no;
      NEW.admin_message := OLD.admin_message;
      IF NEW.user_id <> OLD.user_id OR NEW.course_id <> OLD.course_id THEN RAISE EXCEPTION 'Certificate owner and course cannot change.'; END IF;
    END IF;
    SELECT max(score_percent) INTO NEW.score_percent FROM public.quiz_attempts
      WHERE user_id = NEW.user_id AND course_id = NEW.course_id AND passed;
    IF NEW.score_percent IS NULL THEN RAISE EXCEPTION 'Pass the quiz first.'; END IF;
    IF NEW.payment_timing = 'advance' AND (NULLIF(trim(NEW.payment_method_name),'') IS NULL OR NULLIF(trim(NEW.transaction_id),'') IS NULL OR NULLIF(trim(NEW.proof_url),'') IS NULL) THEN
      RAISE EXCEPTION 'Payment method, transaction and proof are required.';
    END IF;
    IF NEW.payment_timing = 'cod' THEN NEW.payment_method_name := 'Cash on delivery'; NEW.transaction_id := NULL; NEW.proof_url := NULL; END IF;
  END IF;
  IF NEW.status IN ('approved','delivered') AND NEW.certificate_no IS NULL THEN
    NEW.certificate_no := 'INSHIAQ-CERT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_seq')::text, 5, '0');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $function$;