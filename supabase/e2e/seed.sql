insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, extensions.crypt('e2e-local-password', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', jsonb_build_object('name', u.name), now(), now(), '', '', '', ''
from (values
  ('e2e00000-0000-4000-8000-000000000001'::uuid, 'e2e.user@example.test', 'E2E User'),
  ('e2e00000-0000-4000-8000-000000000002'::uuid, 'e2e.admin@example.test', 'E2E Admin')
) as u(id, email, name);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where email like 'e2e.%@example.test';

insert into public.profiles (user_id, display_name, public_profile, is_admin)
values
  ('e2e00000-0000-4000-8000-000000000001', 'E2E User', true, false),
  ('e2e00000-0000-4000-8000-000000000002', 'E2E Admin', true, true)
on conflict (user_id) do update set display_name = excluded.display_name, is_admin = excluded.is_admin, public_profile = true;


insert into public.restaurants (id, name, description, location, price_per_person, rating, review_count, latitude, longitude, creator_id)
values ('e2e00000-0000-4000-8000-000000000010', 'Tasca E2E', 'Restaurante de teste', 'Porto', 15, 4, 1, 41.15, -8.61, 'e2e00000-0000-4000-8000-000000000001');

insert into public.reviews (restaurant_id, user_id, rating, comment)
values ('e2e00000-0000-4000-8000-000000000010', 'e2e00000-0000-4000-8000-000000000001', 4, 'Comentario de teste E2E');

insert into public.lists (id, name, description, creator_id, is_public)
values ('e2e00000-0000-4000-8000-000000000020', 'Lista E2E', 'Lista de teste', 'e2e00000-0000-4000-8000-000000000001', true);

insert into public.list_restaurants (list_id, restaurant_id)
values ('e2e00000-0000-4000-8000-000000000020', 'e2e00000-0000-4000-8000-000000000010');

insert into public.scheduled_meals (id, restaurant_id, organizer_id, meal_date, meal_time, meal_type, duration_minutes)
values
  ('e2e00000-0000-4000-8000-000000000030', 'e2e00000-0000-4000-8000-000000000010', 'e2e00000-0000-4000-8000-000000000001', current_date + 7, '20:00', 'dinner', 90),
  ('e2e00000-0000-4000-8000-000000000031', 'e2e00000-0000-4000-8000-000000000010', 'e2e00000-0000-4000-8000-000000000001', current_date - 7, '13:00', 'lunch', 60);

insert into public.release_notes (version, released_at, title, items)
values ('0.0.1', current_date, 'Release E2E', '{"novo":["Novidade de teste"],"melhorado":["Melhoria de teste"],"corrigido":["Correcao de teste"]}');

insert into public.notifications (user_id, type, title, message)
values ('e2e00000-0000-4000-8000-000000000002', 'system', 'Aviso E2E', 'Notificacao de teste');
