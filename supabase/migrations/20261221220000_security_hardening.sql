DROP FUNCTION IF EXISTS public.exec_sql(text);
DROP FUNCTION IF EXISTS public.create_verified_users_table();

DROP POLICY IF EXISTS profiles_service_role ON public.profiles;

CREATE OR REPLACE FUNCTION public.protect_profile_privileges() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_admin := false;
    NEW.is_active := true;
    NEW.subscription_tier := 'free';
    NEW.subscription_expires_at := NULL;
  ELSIF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier
     OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at THEN
    RAISE EXCEPTION 'privileged profile columns are read-only' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_privileges ON public.profiles;
CREATE TRIGGER protect_profile_privileges BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();

DROP POLICY IF EXISTS "Users can insert their own subscriptions" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can update their own subscriptions" ON public.user_subscriptions;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.public_profiles FROM anon, authenticated;

ALTER FUNCTION public.update_list_restaurant_positions(uuid, uuid[]) SECURITY INVOKER;

REVOKE EXECUTE ON FUNCTION public.get_reviews_with_users(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_display_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.insert_filter_preset(text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_token_valid(text) FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.verified_users') IS NOT NULL THEN
    ALTER TABLE public.verified_users ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.verified_users FROM anon, authenticated;
  END IF;
END;
$$;
