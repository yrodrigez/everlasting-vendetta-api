\set ON_ERROR_STOP on
-- Run with psql in an empty disposable database.
CREATE TABLE public.ev_member (
    id bigint PRIMARY KEY, user_id uuid, character jsonb,
    updated_at timestamptz, is_selected boolean DEFAULT false
);
INSERT INTO public.ev_member (id,user_id,character,is_selected) VALUES
    (1,'00000000-0000-0000-0000-000000000001','{"realm":{"slug":"forever"},"selectedRole":"tank"}',true),
    (2,'00000000-0000-0000-0000-000000000001','{"realm":{"slug":"forever"}}',true),
    (3,'00000000-0000-0000-0000-000000000001','{}',true),
    (4,null,'{}',true);

\ir ../../migrations/character-selection.sql
DO $$
DECLARE
    owner_id uuid := '00000000-0000-0000-0000-000000000001';
BEGIN
    ASSERT (SELECT array_agg(id) FROM ev_member WHERE is_selected) = ARRAY[1::bigint];
    ASSERT NOT EXISTS (SELECT FROM select_member_character(owner_id,3));
    ASSERT NOT EXISTS (SELECT FROM select_member_character(gen_random_uuid(),1));
    ASSERT (SELECT is_selected FROM ev_member WHERE id=1);
    ASSERT (SELECT id FROM select_member_character(owner_id,2)) = 2;
    ASSERT (SELECT id FROM select_member_character(owner_id,2)) = 2;
    ASSERT (SELECT array_agg(id) FROM ev_member WHERE is_selected) = ARRAY[2::bigint];
    ASSERT (SELECT selected_role FROM ev_member WHERE id=1) = 'tank';
    UPDATE ev_member SET selected_role='healer-rdps' WHERE id=1;
    UPDATE ev_member SET character='{"realm":{"slug":"forever"},"selectedRole":"tank"}' WHERE id=1;
    ASSERT (SELECT character->>'selectedRole' FROM ev_member WHERE id=1) = 'healer-rdps';
    ASSERT (SELECT array_agg(id) FROM ev_member WHERE is_selected) = ARRAY[2::bigint];
    BEGIN
        UPDATE ev_member SET is_selected=true WHERE id=1;
        RAISE EXCEPTION 'Duplicate selection allowed';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    UPDATE ev_member SET user_id=null WHERE id=2;
    ASSERT NOT EXISTS (SELECT FROM ev_member WHERE is_selected);
END $$;
