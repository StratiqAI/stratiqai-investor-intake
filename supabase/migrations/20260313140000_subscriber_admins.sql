-- Map Supabase Auth users to stratiqai_subscribers so admin login works with RLS.
-- Insert rows via Dashboard or service_role (e.g. after creating a user in Auth).

CREATE TABLE IF NOT EXISTS public.subscriber_admins (
  auth_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE
);

COMMENT ON TABLE public.subscriber_admins IS 'Maps Auth users to a subscriber for admin dashboard access. RLS limits select to own row.';

ALTER TABLE public.subscriber_admins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscriber_admins_select_own" ON public.subscriber_admins
  FOR SELECT USING (auth_user_id = auth.uid());

-- Only service_role (or migrations) can insert/update/delete. No policy = anon/authenticated cannot.

-- auth_subscriber_id(): prefer subscriber from subscriber_admins for current auth.uid(), else JWT.
CREATE OR REPLACE FUNCTION public.auth_subscriber_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT subscriber_id FROM public.subscriber_admins WHERE auth_user_id = auth.uid() LIMIT 1),
    (auth.jwt() -> 'app_metadata' ->> 'subscriber_id')::uuid,
    (auth.jwt() ->> 'subscriber_id')::uuid
  )::uuid;
$$;
