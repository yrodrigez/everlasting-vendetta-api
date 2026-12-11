import {
    characterNameFromSlug,
    isValidCharacterName,
    toCharacterSlug,
} from "@domain/entities/wow/character-name";
import { describe, expect, it } from "@jest/globals";

describe("isValidCharacterName", () => {
    it.each([
        ["forever", "rime-fang", true],
        ["forever", "Rime Fang", true],
        ["forever", "ab-lastotemhardx", false],
        ["forever", "rime", false],
        ["forever", "rime-fang-extra", false],
        ["forever", "r1me-fang", false],
        ["spineshatter", "Alveric", true],
        ["living-flame", "ñandú", true],
        ["spineshatter", "rime-fang", false],
        ["spineshatter", "Rime Fang", false],
        ["spineshatter", "x", false],
        ["spineshatter", "alveric1", false],
        ["spineshatter", "abcdefghijklm", false],
    ])("on %p, %p is valid: %p", (realmSlug, name, expected) => {
        expect(isValidCharacterName(realmSlug, name)).toBe(expected);
    });
});

describe("Character Slug", () => {
    it.each([
        ["Rime Fang", "rime-fang"],
        ["rime-fang", "rime-fang"],
        ["  Rime   Fang ", "rime-fang"],
        ["Alveric", "alveric"],
        ["Ñandú", "ñandú"],
    ])("turns %p into %p", (name, slug) => {
        expect(toCharacterSlug(name)).toBe(slug);
    });
});

describe("characterNameFromSlug", () => {
    it.each([
        ["forever", "rime-fang", "rime fang"],
        ["forever", "Rime Fang", "Rime Fang"],
        ["spineshatter", "Alveric", "Alveric"],
        ["spineshatter", " alveric ", "alveric"],
    ])("on %p, %p is the character %p", (realmSlug, slug, name) => {
        expect(characterNameFromSlug(realmSlug, slug)).toBe(name);
    });
});
