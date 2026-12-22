CREATE OR REPLACE FUNCTION public.current_email_confirmed() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL);
$$;

REVOKE ALL ON FUNCTION public.current_email_confirmed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_email_confirmed() TO authenticated, service_role;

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
    NEW.is_verified := false;
    NEW.verified_at := NULL;
    NEW.verification_method := NULL;
    NEW.login_attempts := 0;
    NEW.locked_until := NULL;
    NEW.total_reviews := 0;
    NEW.total_lists := 0;
    NEW.total_restaurants_added := 0;
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier
     OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
     OR NEW.login_attempts IS DISTINCT FROM OLD.login_attempts
     OR NEW.locked_until IS DISTINCT FROM OLD.locked_until
     OR NEW.total_reviews IS DISTINCT FROM OLD.total_reviews
     OR NEW.total_lists IS DISTINCT FROM OLD.total_lists
     OR NEW.total_restaurants_added IS DISTINCT FROM OLD.total_restaurants_added THEN
    RAISE EXCEPTION 'privileged profile columns are read-only' USING ERRCODE = '42501';
  END IF;
  IF (NEW.is_verified IS DISTINCT FROM OLD.is_verified
      OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.verification_method IS DISTINCT FROM OLD.verification_method)
     AND NOT (NEW.is_verified IS TRUE AND public.current_email_confirmed()) THEN
    RAISE EXCEPTION 'verification requires a confirmed email' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.update_user_stats() SECURITY DEFINER SET search_path TO 'pg_catalog', 'public';
ALTER FUNCTION public.update_user_stats_delete() SECURITY DEFINER SET search_path TO 'pg_catalog', 'public';

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
