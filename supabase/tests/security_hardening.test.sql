BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(24);

INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-0000000000aa', 'owner@example.test');
INSERT INTO public.profiles (user_id, display_name, public_profile)
VALUES ('00000000-0000-0000-0000-0000000000aa', 'owner', true)
ON CONFLICT (user_id) DO UPDATE SET public_profile = true;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-0000000000bb', 'stranger@example.test');
INSERT INTO public.profiles (user_id, display_name, phone_number)
VALUES ('00000000-0000-0000-0000-0000000000bb', 'stranger', '900000000')
ON CONFLICT (user_id) DO UPDATE SET phone_number = '900000000';
INSERT INTO public.restaurants (id, name) VALUES ('00000000-0000-0000-0000-0000000000cc', 'probe');
INSERT INTO public.scheduled_meals (id, restaurant_id, organizer_id, meal_date, meal_time, meal_type)
VALUES ('00000000-0000-0000-0000-0000000000dd', '00000000-0000-0000-0000-0000000000cc', '00000000-0000-0000-0000-0000000000bb', '2027-01-01', '20:00', 'dinner');

SELECT hasnt_function('public', 'exec_sql', 'exec_sql is gone');
SELECT hasnt_function('public', 'create_verified_users_table', 'table factory is gone');

SET LOCAL ROLE anon;
SELECT throws_ok($$ UPDATE public.profiles SET display_name = 'x' WHERE user_id = '00000000-0000-0000-0000-0000000000aa' RETURNING 1 $$, '42501', NULL, 'anon cannot update profiles');
SELECT throws_ok($$ UPDATE public.public_profiles SET display_name = 'x' $$, '42501', NULL, 'anon cannot write through the view');
SELECT throws_ok($$ SELECT * FROM public.get_reviews_with_users('00000000-0000-0000-0000-0000000000aa') $$, '42501', NULL, 'anon cannot read reviewer emails');
SELECT throws_ok($$ SELECT public.get_user_display_name('00000000-0000-0000-0000-0000000000aa') $$, '42501', NULL, 'anon cannot read names by id');
SELECT throws_ok($$ SELECT phone_number FROM public.profiles $$, '42501', NULL, 'anon cannot read phone numbers');
SELECT throws_ok($$ SELECT login_attempts FROM public.profiles $$, '42501', NULL, 'anon cannot read login attempts');
SELECT throws_ok($$ SELECT 1 FROM public.scheduled_meals $$, '42501', NULL, 'anon cannot read scheduled meals');
SELECT throws_ok($$ SELECT 1 FROM public.meal_participants $$, '42501', NULL, 'anon cannot read meal participants');

RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE public.profiles SET is_admin = true WHERE user_id = auth.uid() $$, '42501', NULL, 'user cannot become admin');
SELECT throws_ok($$ UPDATE public.profiles SET subscription_tier = 'pro' WHERE user_id = auth.uid() $$, '42501', NULL, 'user cannot upgrade itself');
SELECT isnt_empty($$ UPDATE public.profiles SET bio = 'hello' WHERE user_id = auth.uid() RETURNING 1 $$, 'user can still edit own bio');
SELECT throws_ok($$ INSERT INTO public.user_subscriptions (user_id, status) VALUES (auth.uid(), 'active') $$, '42501', NULL, 'user cannot grant itself a subscription');
SELECT throws_ok($$ SELECT phone_number FROM public.profiles $$, '42501', NULL, 'user cannot read phone numbers from the table');
SELECT is_empty($$ UPDATE public.profiles SET bio = 'x' WHERE user_id = '00000000-0000-0000-0000-0000000000bb' RETURNING 1 $$, 'user cannot edit another profile');
SELECT results_eq($$ SELECT user_id FROM public.get_own_profile() $$, $$ VALUES (auth.uid()) $$, 'own profile only');
SELECT is_empty($$ SELECT 1 FROM public.scheduled_meals WHERE id = '00000000-0000-0000-0000-0000000000dd' $$, 'stranger cannot see a meal');
RESET ROLE;
INSERT INTO public.meal_participants (scheduled_meal_id, user_id) VALUES ('00000000-0000-0000-0000-0000000000dd', '00000000-0000-0000-0000-0000000000aa');
SET LOCAL ROLE authenticated;
SELECT isnt_empty($$ SELECT 1 FROM public.scheduled_meals WHERE id = '00000000-0000-0000-0000-0000000000dd' $$, 'participant sees the meal');
SELECT isnt_empty($$ SELECT 1 FROM public.meal_participants WHERE scheduled_meal_id = '00000000-0000-0000-0000-0000000000dd' $$, 'participant sees participants');

RESET ROLE;
DELETE FROM public.profiles WHERE user_id = '00000000-0000-0000-0000-0000000000aa';
SET LOCAL ROLE authenticated;
INSERT INTO public.profiles (user_id, display_name, is_admin, subscription_tier) VALUES (auth.uid(), 'owner', true, 'pro');
SELECT results_eq($$ SELECT is_admin, subscription_tier::text FROM public.get_own_profile() $$, $$ VALUES (false, 'free'::text) $$, 'privileges are reset on insert');

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT isnt_empty($$ UPDATE public.profiles SET is_admin = true WHERE user_id = '00000000-0000-0000-0000-0000000000aa' RETURNING 1 $$, 'service role can grant admin');

RESET ROLE;
SELECT is((SELECT prosecdef FROM pg_proc WHERE proname = 'update_list_restaurant_positions'), false, 'reorder respects RLS');
SELECT is_empty($$ SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND qual = 'true' AND cmd <> 'SELECT' $$, 'no permissive write policy on profiles');

SELECT * FROM finish();
ROLLBACK;
