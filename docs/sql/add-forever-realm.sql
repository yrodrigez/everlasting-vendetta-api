-- Enables Forever for users: once this row exists, getAllowedRealms returns
-- forever (realm pickers, apply, character pages) and Forever characters count
-- for isGuildMember.
--
-- Run only after the frontend branch feat/forever-realm is deployed.
-- The id must match FOREVER_REALM.id in src/domain/entities/wow/forever-realm.ts
-- (see docs/adr/0001-forever-as-realm-slug.md).

insert into public.realms (id, name, slug)
values (999999, 'Forever', 'forever')
on conflict (id) do nothing;

-- Rollback:
-- delete from public.realms where id = 999999 and slug = 'forever';
