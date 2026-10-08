CREATE TABLE public.ad_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX ad_views_user_course ON public.ad_views(user_id, course_id);
GRANT SELECT ON public.ad_views TO authenticated;
GRANT ALL ON public.ad_views TO service_role;
ALTER TABLE public.ad_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own ad views" ON public.ad_views FOR SELECT TO authenticated USING (auth.uid() = user_id);