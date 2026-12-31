DO $$
DECLARE
  pair record;
  en_id uuid;
  pt_id uuid;
BEGIN
  FOR pair IN
    SELECT en_name, pt_name
    FROM (VALUES
      ('Mediterranean', 'Mediterrânea'),
      ('Fusion', 'Fusão'),
      ('Organic', 'Orgânica')
    ) AS pairs(en_name, pt_name)
  LOOP
    SELECT id INTO en_id FROM public.cuisine_types WHERE name = pair.en_name;
    SELECT id INTO pt_id FROM public.cuisine_types WHERE name = pair.pt_name;
    CONTINUE WHEN en_id IS NULL OR pt_id IS NULL;
    DELETE FROM public.restaurant_cuisine_types
    WHERE cuisine_type_id = en_id
      AND restaurant_id IN (
        SELECT restaurant_id
        FROM public.restaurant_cuisine_types
        WHERE cuisine_type_id = pt_id
      );
    UPDATE public.restaurant_cuisine_types
    SET cuisine_type_id = pt_id
    WHERE cuisine_type_id = en_id;
    DELETE FROM public.cuisine_types WHERE id = en_id;
  END LOOP;
END $$;