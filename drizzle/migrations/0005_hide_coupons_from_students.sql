DROP POLICY IF EXISTS "Authenticated users view coupon eligibility" ON public.coupon_courses;
DROP POLICY IF EXISTS "Authenticated users view active coupons" ON public.coupons;
CREATE POLICY "Admins view coupons" ON public.coupons FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));