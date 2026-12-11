import { WoWCharacter } from "../entities/wow/wow-character";

export const CHARACTER_PROFILE_RESOURCES = [
    "equipment",
    "specializations",
    "statistics",
] as const;

export type CharacterProfileResource =
    (typeof CHARACTER_PROFILE_RESOURCES)[number];

export interface IWowCharacterService {
    getCharacterAvatar(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<string>;
    getCharacter(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<WoWCharacter>;
    getCharacterWithAvatar(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<WoWCharacter>;
    /** A character profile sub-resource, as Blizzard sends it (without links). */
    getCharacterProfileResource(
        realmSlug: string,
        characterName: string,
        resource: CharacterProfileResource,
        token: string
    ): Promise<Record<string, unknown>>;
}
