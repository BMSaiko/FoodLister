DROP POLICY IF EXISTS "profiles_service_role" ON public.profiles;
DROP POLICY IF EXISTS "profiles_read_public" ON public.profiles;
CREATE POLICY "profiles_read_authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);

REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE SELECT ON TABLE public.profiles FROM authenticated;
GRANT SELECT (id, user_id, display_name, bio, avatar_url, website, location, created_at, updated_at,
  user_id_code, public_profile, total_reviews, total_lists, total_restaurants_added, is_admin,
  is_verified, verified_at, verification_method, is_active)
  ON public.profiles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_own_profile() RETURNS SETOF public.profiles
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
  SELECT * FROM public.profiles WHERE user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_own_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_own_profile() TO authenticated, service_role;

ALTER VIEW public.public_profiles SET (security_invoker = true);
REVOKE ALL ON public.public_profiles FROM anon, authenticated;
GRANT SELECT ON public.public_profiles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_meal_member(meal uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
  SELECT EXISTS (SELECT 1 FROM public.scheduled_meals WHERE id = meal AND organizer_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.meal_participants WHERE scheduled_meal_id = meal AND user_id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_meal_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_meal_member(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Anyone can view scheduled meals" ON public.scheduled_meals;
CREATE POLICY "Members can view scheduled meals" ON public.scheduled_meals FOR SELECT TO authenticated
  USING (organizer_id = auth.uid() OR public.is_meal_member(id));
DROP POLICY IF EXISTS "Anyone can view meal participants" ON public.meal_participants;
CREATE POLICY "Members can view meal participants" ON public.meal_participants FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_meal_member(scheduled_meal_id));
REVOKE ALL ON TABLE public.scheduled_meals, public.meal_participants FROM anon;
