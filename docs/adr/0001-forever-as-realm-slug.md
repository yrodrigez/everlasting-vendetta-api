# Forever is a realm slug, even though Blizzard's URL has none

Blizzard identifies Forever characters as `/profile/wow/character/{name}-{surname}?namespace=profile-forever-eu`, with no realm segment. We still treat `forever` as a regular **Realm** slug everywhere in the API (routes `/:realm/:name`, `character->realm->>slug`, the `realms` table, roster, gear score) and drop it only when building the Blizzard URL. This keeps the domain, columns and routes unchanged; the cost is that the API path (`/forever/name-surname`) no longer mirrors Blizzard's.

## Considered Options

- **Null or absent realm for Forever characters**: rejected. Every lookup, route and uniqueness check keys on realm + name; a missing realm would need special cases throughout and new routes.
- **Separate "game version" concept alongside realm**: rejected for now. More accurate, but changes the domain model and stored data for a single realm.

## Consequences

- Blizzard returns no realm at all for Forever (character, roster or account profile), so responses from `profile-forever-eu` are normalized at the Blizzard boundary to `realm = { slug: "forever", name: "Forever", id: 999999 }`. The id is ours, chosen to never match a real Blizzard realm id, and the `forever` row in the `realms` table uses the same value, because `isGuildMember` matches characters to allowed realms by id.
