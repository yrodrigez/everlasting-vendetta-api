import { isForeverRealm } from "./forever-realm";

const SINGLE_NAME = /^\p{L}{2,12}$/u;
const NAME_AND_SURNAME = /^\p{L}{2,12}-\p{L}{2,12}$/u;

/**
 * Character Slug: URL form of a Character Name, same convention as a realm
 * slug (lowercase, spaces replaced by hyphens). "Rime Fang" -> "rime-fang".
 */
export function toCharacterSlug(name: string): string {
    return name.trim().toLocaleLowerCase().replace(/\s+/g, "-");
}

/**
 * Character Name for a slug received from our own URLs. Only Forever names
 * contain a space, so only there are hyphens turned back into spaces. Case is
 * not restored: lookups by name are case-insensitive.
 */
export function characterNameFromSlug(realmSlug: string, slug: string): string {
    const trimmed = slug.trim();
    return isForeverRealm(realmSlug) ? trimmed.replace(/-/g, " ") : trimmed;
}

/**
 * Accepts a Character Name or its Character Slug. On Forever a character is
 * always "Name Surname"; on every other realm it is a single name.
 */
export function isValidCharacterName(
    realmSlug: string,
    nameOrSlug: string
): boolean {
    const slug = toCharacterSlug(nameOrSlug);
    return isForeverRealm(realmSlug)
        ? NAME_AND_SURNAME.test(slug)
        : SINGLE_NAME.test(slug);
}
