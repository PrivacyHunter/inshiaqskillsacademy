REVOKE SELECT, UPDATE, DELETE ON public.contact_messages FROM anon;
GRANT ALL ON public.contact_messages TO service_role;