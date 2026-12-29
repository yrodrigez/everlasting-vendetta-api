\set ON_ERROR_STOP on
-- Run with psql in an empty disposable ev_selection_test database, then run
-- Jest with SELECTION_TEST_PORT set to the local PostgreSQL port.
CREATE TABLE public.ev_member (
    id bigint PRIMARY KEY, user_id uuid, character jsonb,
    updated_at timestamptz, is_selected boolean DEFAULT false,
    created_at timestamptz DEFAULT now(), wow_account_id bigint, registration_source text
);
INSERT INTO public.ev_member (id,user_id,character,is_selected) VALUES
    (1,'00000000-0000-0000-0000-000000000001','{"realm":{"slug":"forever"},"selectedRole":"tank"}',true),
    (2,'00000000-0000-0000-0000-000000000001','{"realm":{"slug":"forever"}}',true),
    (3,'00000000-0000-0000-0000-000000000001','{}',true),
    (4,null,'{}',true);

\ir ../../migrations/character-selection.sql
DO $$
BEGIN
    ASSERT (SELECT array_agg(id) FROM ev_member WHERE is_selected) = ARRAY[1::bigint];
    ASSERT (SELECT selected_role FROM ev_member WHERE id=1) = 'tank';
    UPDATE ev_member SET selected_role='healer-rdps' WHERE id=1;
    UPDATE ev_member SET character='{"realm":{"slug":"forever"},"selectedRole":"tank"}' WHERE id=1;
    ASSERT (SELECT selected_role FROM ev_member WHERE id=1) = 'healer-rdps';
    ASSERT (SELECT array_agg(id) FROM ev_member WHERE is_selected) = ARRAY[1::bigint];
    BEGIN
        UPDATE ev_member SET is_selected=true WHERE id=2;
        RAISE EXCEPTION 'Duplicate selection allowed';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    UPDATE ev_member SET user_id=null, is_selected=false WHERE id=1;
    ASSERT NOT EXISTS (SELECT FROM ev_member WHERE is_selected);
END $$;

-- Fixture for character-selection-postgres.spec.ts. Force a late write error on 5.
UPDATE ev_member SET user_id='00000000-0000-0000-0000-000000000001' WHERE id=1;
INSERT INTO ev_member (id,user_id,character) SELECT 5,user_id,character FROM ev_member WHERE id=2;
ALTER TABLE ev_member ADD CONSTRAINT simulate_failure CHECK (id <> 5 OR NOT is_selected);
