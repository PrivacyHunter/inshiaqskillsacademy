ALTER TABLE public.lectures ADD COLUMN IF NOT EXISTS module_title text;

CREATE TABLE public.lecture_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lecture_id uuid NOT NULL REFERENCES public.lectures(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lecture_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lecture_notes TO authenticated;
GRANT ALL ON public.lecture_notes TO service_role;
ALTER TABLE public.lecture_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own notes" ON public.lecture_notes FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND public.has_course_access(auth.uid(), course_id));
CREATE TRIGGER trg_lecture_notes_updated BEFORE UPDATE ON public.lecture_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();