DROP POLICY IF EXISTS "reward_settings_read" ON public.reward_settings;
REVOKE ALL ON public.reward_settings FROM anon;
CREATE POLICY "reward_settings_read" ON public.reward_settings FOR SELECT TO authenticated USING (id = true AND auth.uid() IS NOT NULL);