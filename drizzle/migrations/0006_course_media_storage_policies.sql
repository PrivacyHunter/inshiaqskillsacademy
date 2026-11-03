CREATE POLICY "Admins manage course media" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id IN ('course-media','lecture-videos') AND private.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (bucket_id IN ('course-media','lecture-videos') AND private.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Enrolled students read lecture videos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'lecture-videos' AND (
    public.has_course_access(auth.uid(), ((storage.foldername(name))[1])::uuid)
    OR EXISTS (SELECT 1 FROM public.lectures l WHERE l.is_preview AND l.video_url = 'storage:' || name)
  ));