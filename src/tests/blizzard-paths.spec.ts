import {
    buildCharacterPath,
    buildGuildPath,
    findNamespace,
} from "@infrastructure/environment";
import { InvalidCharacterNameError } from "@errors/invalid-character-name-error";
import { describe, expect, it } from "@jest/globals";

describe("Blizzard character path", () => {
    it.each([
        ["forever", "Rime Fang", "/profile/wow/character/rime-fang"],
        ["forever", "rime-fang", "/profile/wow/character/rime-fang"],
        ["spineshatter", "Alveric", "/profile/wow/character/spineshatter/alveric"],
        ["living-flame", "Ñandú", "/profile/wow/character/living-flame/%C3%B1and%C3%BA"],
    ])("on %p, %p is fetched from %p", (realmSlug, name, path) => {
        expect(buildCharacterPath(realmSlug, name)).toBe(path);
    });

    it.each([
        ["forever", "rime"],
        ["spineshatter", "rime-fang"],
        ["spineshatter", "../../data/wow/token"],
    ])("rejects %p / %p before calling Blizzard", (realmSlug, name) => {
        expect(() => buildCharacterPath(realmSlug, name)).toThrow(
            InvalidCharacterNameError
        );
    });
});

describe("Blizzard guild path", () => {
    it.each([
        ["forever", "/data/wow/guild/everlasting-vendetta"],
        ["spineshatter", "/data/wow/guild/spineshatter/everlasting-vendetta"],
    ])("on %p, the guild lives at %p", (realmSlug, path) => {
        expect(buildGuildPath(realmSlug, "everlasting-vendetta")).toBe(path);
    });
});

describe("Forever namespaces", () => {
    it("reads Forever profiles from the forever profile namespace", () => {
        expect(findNamespace("forever", "profile")).toBe("profile-forever-eu");
    });

    it("uses the unversioned static namespace alias", () => {
        expect(findNamespace("forever", "static")).toBe("static-forever-eu");
    });
});
