\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES ('00000000-0000-4000-8000-000000000001', 'probe@example.test');
INSERT INTO public.profiles (user_id, display_name, user_id_code)
VALUES ('00000000-0000-4000-8000-000000000001', 'probe', 'PRB001')
ON CONFLICT (user_id) DO NOTHING;
INSERT INTO public.restaurants (id, name) VALUES ('00000000-0000-4000-8000-000000000002', 'probe');
INSERT INTO public.reviews (restaurant_id, user_id, rating, user_name)
VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 4, 'probe');
INSERT INTO public.subscription_plans (id, name, price_monthly) VALUES ('00000000-0000-4000-8000-000000000003', 'probe', 1);
UPDATE public.profiles SET total_reviews = 1 WHERE user_id = '00000000-0000-4000-8000-000000000001';

CREATE FUNCTION pg_temp.expect_denied(statement text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE statement;
  RAISE EXCEPTION 'allowed: %', statement;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'denied: %', statement;
END;
$$;

GRANT EXECUTE ON FUNCTION pg_temp.expect_denied(text) TO authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect_denied(format('UPDATE public.profiles SET %s WHERE user_id = auth.uid()', assignment))
FROM unnest(ARRAY['is_admin = true', 'is_active = false', 'subscription_tier = ''premium''',
  'is_verified = true', 'verified_at = now()', 'login_attempts = 9', 'locked_until = now()',
  'total_reviews = 99', 'total_lists = 99', 'total_restaurants_added = 99']) AS assignment;
SELECT pg_temp.expect_denied('INSERT INTO public.user_subscriptions (user_id, plan_id, status) VALUES (auth.uid(), ''00000000-0000-4000-8000-000000000003'', ''active'')');
UPDATE public.profiles SET bio = 'probe' WHERE user_id = auth.uid();
DELETE FROM public.reviews WHERE user_id = auth.uid();
RESET ROLE;

DO $$
BEGIN
  IF (SELECT total_reviews FROM public.profiles WHERE user_id = '00000000-0000-4000-8000-000000000001') <> 0 THEN
    RAISE EXCEPTION 'delete trigger did not refresh counters';
  END IF;
END;
$$;

UPDATE auth.users SET email_confirmed_at = now() WHERE id = '00000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
UPDATE public.profiles SET is_verified = true, verified_at = now(), verification_method = 'email' WHERE user_id = auth.uid();
RESET ROLE;

SET LOCAL ROLE service_role;
UPDATE public.profiles SET is_admin = true, subscription_tier = 'premium' WHERE user_id = '00000000-0000-4000-8000-000000000001';
INSERT INTO public.user_subscriptions (user_id, plan_id, status)
VALUES ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'active');
RESET ROLE;

CREATE TABLE public.probe_new_table (id int);
CREATE FUNCTION public.probe_new_function() RETURNS int LANGUAGE sql AS 'SELECT 1';
DO $$
BEGIN
  IF has_table_privilege('anon', 'public.probe_new_table', 'SELECT')
     OR has_function_privilege('anon', 'public.probe_new_function()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still receives default grants';
  END IF;
  IF to_regclass('public.verified_users') IS NOT NULL
     AND has_table_privilege('anon', 'public.verified_users', 'SELECT') THEN
    RAISE EXCEPTION 'anon can read verified_users';
  END IF;
END;
$$;

SELECT 'PRIVILEGES_OK';
ROLLBACK;
