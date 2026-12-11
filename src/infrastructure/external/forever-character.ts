import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";

type BlizzardForeverCharacter = {
    name?: string;
    surname?: string;
    realm?: unknown;
    [key: string]: unknown;
};

/**
 * Blizzard returns Forever characters with the name split in `name` and
 * `surname` and with no realm. Give them the identity the rest of the API
 * expects: Character Name "Name Surname" and the Forever realm.
 */
export function withForeverIdentity<T extends BlizzardForeverCharacter>(
    character: T
): T & { name: string; realm: typeof FOREVER_REALM } {
    const name = [character.name, character.surname]
        .filter((part): part is string => Boolean(part?.trim()))
        .map((part) => part.trim())
        .join(" ");
    return { ...character, name, realm: { ...FOREVER_REALM } };
}
