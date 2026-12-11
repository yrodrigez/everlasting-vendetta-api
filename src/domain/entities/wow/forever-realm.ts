import type { Realm } from "./wow-character";

/**
 * Blizzard has no realm for Forever; we treat the whole game version as one
 * realm. The id is ours and must never match a real Blizzard realm id; the
 * `forever` row of the `realms` table uses the same value.
 * See docs/adr/0001-forever-as-realm-slug.md.
 */
export const FOREVER_REALM: Readonly<Realm> = Object.freeze({
    slug: "forever",
    name: "Forever",
    id: 999999,
});

export function isForeverRealm(realmSlug: string): boolean {
    return realmSlug.trim().toLowerCase() === FOREVER_REALM.slug;
}
