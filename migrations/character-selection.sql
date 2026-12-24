BEGIN;
LOCK TABLE public.ev_member IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE public.ev_member ADD COLUMN IF NOT EXISTS selected_role text
    CHECK (selected_role IN ('tank','healer','dps','rdps','tank-healer',
        'tank-dps','healer-dps','tank-rdps','healer-rdps'));

UPDATE public.ev_member SET selected_role = character->>'selectedRole'
WHERE selected_role IS NULL AND character->>'selectedRole' IN
    ('tank','healer','dps','rdps','tank-healer','tank-dps','healer-dps','tank-rdps','healer-rdps');

UPDATE public.ev_member SET is_selected = false
WHERE is_selected AND (user_id IS NULL OR
    coalesce(character #>> '{realm,slug}', '') !~ '[^[:space:]]');

WITH ranked AS (
    SELECT id, row_number() OVER (
        PARTITION BY user_id ORDER BY updated_at DESC NULLS LAST, id
    ) AS position
    FROM public.ev_member WHERE is_selected
)
UPDATE public.ev_member m SET is_selected = false
FROM ranked r WHERE m.id = r.id AND r.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS ev_member_one_selected_per_user
    ON public.ev_member (user_id) WHERE is_selected;

CREATE OR REPLACE FUNCTION public.guard_member_preferences()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
    -- Profile refreshes replace the entire JSON object. Only selected_role
    -- may change the preference; keep legacy JSON readers in sync.
    IF NEW.selected_role IS NULL THEN
        NEW.character := NEW.character::jsonb - 'selectedRole';
    ELSE
        NEW.character := jsonb_set(NEW.character::jsonb, '{selectedRole}', to_jsonb(NEW.selected_role));
    END IF;
    IF NEW.user_id IS NULL OR NEW.user_id IS DISTINCT FROM OLD.user_id
        OR coalesce(NEW.character #>> '{realm,slug}', '') !~ '[^[:space:]]'
    THEN
        NEW.is_selected := false;
    END IF;
    RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER guard_member_preferences
BEFORE INSERT OR UPDATE ON public.ev_member
FOR EACH ROW EXECUTE FUNCTION public.guard_member_preferences();

COMMIT;
