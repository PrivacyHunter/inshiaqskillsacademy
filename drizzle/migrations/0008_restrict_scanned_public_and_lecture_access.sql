DROP POLICY IF EXISTS "Anyone can read settings" ON public.site_settings;
CREATE POLICY "Public site display settings" ON public.site_settings FOR SELECT TO anon, authenticated
USING (key IN ('site_name', 'tagline', 'since', 'about_text', 'contact_email', 'contact_phone', 'whatsapp_channel', 'courses_notice', 'certificate_delivery', 'payment_note'));
CREATE POLICY "Students read certificate ad configuration" ON public.site_settings FOR SELECT TO authenticated
USING (key = 'ad_videos' AND auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can send a message" ON public.contact_messages;
CREATE POLICY "Validated public contact submissions" ON public.contact_messages FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) BETWEEN 2 AND 80
  AND char_length(email) BETWEEN 3 AND 255
  AND email = btrim(email)
  AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  AND (subject IS NULL OR char_length(btrim(subject)) <= 120)
  AND char_length(btrim(message)) BETWEEN 5 AND 1000
  AND is_read = false
);
REVOKE INSERT ON public.contact_messages FROM anon, authenticated;
GRANT INSERT (name, email, subject, message) ON public.contact_messages TO anon, authenticated;

DROP POLICY IF EXISTS "Enrolled students read lecture videos" ON storage.objects;
CREATE POLICY "Students read authorized lecture videos" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'lecture-videos'
  AND auth.uid() IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.lectures l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.video_url = 'storage:' || storage.objects.name
      AND split_part(storage.objects.name, '/', 1) = c.id::text
      AND c.published
      AND (
        l.is_preview OR c.is_free
        OR EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.course_id = c.id
            AND e.user_id = auth.uid()
            AND e.status = 'approved'
            AND (e.access_expires_at IS NULL OR e.access_expires_at > now())
        )
      )
  )
);