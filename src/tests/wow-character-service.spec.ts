import { WowCharacterService } from "@infrastructure/external/wow-character-service";
import type { BattleNetHttpClient } from "@infrastructure/external/battle-net-http-client";
import { InvalidCharacterNameError } from "@errors/invalid-character-name-error";
import { BlizzardApiError } from "@errors/blizzard-api-error";
import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";
import { describe, expect, it } from "@jest/globals";
import foreverCharacter from "./fixtures/blizzard/forever/character.json";
import foreverMedia from "./fixtures/blizzard/forever/character-media.json";

type Route = { status?: number; body: unknown };

/** Fake Blizzard: answers by path, records every URL requested. */
const fakeBlizzard = (routes: Record<string, Route>) => {
    const requested: URL[] = [];
    const httpClient = {
        fetch: async (input: Parameters<typeof fetch>[0]) => {
            const url = new URL(String(input));
            requested.push(url);
            const route = routes[url.pathname];
            if (!route) return new Response("Not Found", { status: 404 });
            return new Response(JSON.stringify(route.body), {
                status: route.status ?? 200,
            });
        },
    } as unknown as BattleNetHttpClient;
    return { httpClient, requested };
};

describe("WowCharacterService on Forever", () => {
    it("fetches the character by slug, without realm, from the Forever namespace", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/aldo-ferro": { body: foreverCharacter },
        });
        const service = new WowCharacterService(blizzard.httpClient);

        await service.getCharacter("forever", "Aldo Ferro", "token");

        expect(blizzard.requested).toHaveLength(1);
        expect(blizzard.requested[0].pathname).toBe(
            "/profile/wow/character/aldo-ferro"
        );
        expect(blizzard.requested[0].searchParams.get("namespace")).toBe(
            "profile-forever-eu"
        );
    });

    it("returns the character with its full name and the Forever realm", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/aldo-ferro": { body: foreverCharacter },
        });
        const service = new WowCharacterService(blizzard.httpClient);

        const character = await service.getCharacter(
            "forever",
            "aldo-ferro",
            "token"
        );

        expect(character.name).toBe("Aldo Ferro");
        expect(character.realm).toEqual(FOREVER_REALM);
        expect(character.guild?.name).toBe("Everlasting Vendetta");
        expect(character.level).toBe(60);
    });

    it("rejects a name without surname without calling Blizzard", async () => {
        const blizzard = fakeBlizzard({});
        const service = new WowCharacterService(blizzard.httpClient);

        await expect(
            service.getCharacter("forever", "aldo", "token")
        ).rejects.toThrow(InvalidCharacterNameError);
        expect(blizzard.requested).toHaveLength(0);
    });

    it("fetches the avatar by slug, without realm", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/aldo-ferro/character-media": {
                body: foreverMedia,
            },
        });
        const service = new WowCharacterService(blizzard.httpClient);

        const avatar = await service.getCharacterAvatar(
            "forever",
            "Aldo Ferro",
            "token"
        );

        expect(avatar).toBe(
            "https://render.worldofwarcraft.com/forever-eu/character/0000/00/avatar.jpg"
        );
    });
});

describe("WowCharacterService on classic realms", () => {
    it("keeps fetching by realm and name and keeps Blizzard's realm", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/spineshatter/alveric": {
                body: {
                    id: 1,
                    name: "Alveric",
                    realm: { slug: "spineshatter", name: "Spineshatter", id: 6412 },
                    level: 60,
                },
            },
        });
        const service = new WowCharacterService(blizzard.httpClient);

        const character = await service.getCharacter(
            "spineshatter",
            "Alveric",
            "token"
        );

        expect(blizzard.requested[0].searchParams.get("namespace")).toBe(
            "profile-classicann-eu"
        );
        expect(character.name).toBe("Alveric");
        expect(character.realm).toEqual({
            slug: "spineshatter",
            name: "Spineshatter",
            id: 6412,
        });
    });

    it("rejects an invalid name with InvalidCharacterNameError", async () => {
        const service = new WowCharacterService(fakeBlizzard({}).httpClient);

        await expect(
            service.getCharacter("spineshatter", "x1", "token")
        ).rejects.toThrow(InvalidCharacterNameError);
    });
});

describe("WowCharacterService.getCharacterProfileResource", () => {
    it.each(["equipment", "specializations", "statistics"] as const)(
        "returns Forever %s as Blizzard sends it, without links",
        async (resource) => {
            const blizzard = fakeBlizzard({
                [`/profile/wow/character/aldo-ferro/${resource}`]: {
                    body: { _links: { self: {} }, character: { name: "Aldo" } },
                },
            });
            const service = new WowCharacterService(blizzard.httpClient);

            const body = await service.getCharacterProfileResource(
                "forever",
                "Aldo Ferro",
                resource,
                "token"
            );

            expect(body).toEqual({ character: { name: "Aldo" } });
            expect(blizzard.requested[0].searchParams.get("namespace")).toBe(
                "profile-forever-eu"
            );
        }
    );

    it("reports a character Blizzard does not know as a 404", async () => {
        const service = new WowCharacterService(fakeBlizzard({}).httpClient);

        const error = await service
            .getCharacterProfileResource("spineshatter", "Alveric", "statistics", "token")
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(BlizzardApiError);
        expect((error as BlizzardApiError).statusCode).toBe(404);
    });

    it("rejects an invalid name without calling Blizzard", async () => {
        const blizzard = fakeBlizzard({});
        const service = new WowCharacterService(blizzard.httpClient);

        await expect(
            service.getCharacterProfileResource("forever", "aldo", "statistics", "token")
        ).rejects.toThrow(InvalidCharacterNameError);
        expect(blizzard.requested).toHaveLength(0);
    });
});
