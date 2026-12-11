import { CharacterEquipmentService } from "@infrastructure/external/character-equipment-service";
import type { BattleNetHttpClient } from "@infrastructure/external/battle-net-http-client";
import { InvalidCharacterNameError } from "@errors/invalid-character-name-error";
import { describe, expect, it } from "@jest/globals";
import foreverEquipment from "./fixtures/blizzard/forever/equipment.json";

const fakeBlizzard = (routes: Record<string, unknown>) => {
    const requested: URL[] = [];
    const httpClient = {
        fetch: async (input: Parameters<typeof fetch>[0]) => {
            const url = new URL(String(input));
            requested.push(url);
            const body = routes[url.pathname];
            return body
                ? new Response(JSON.stringify(body), { status: 200 })
                : new Response("Not Found", { status: 404 });
        },
    } as unknown as BattleNetHttpClient;
    return { httpClient, requested };
};

describe("CharacterEquipmentService", () => {
    it("fetches Forever equipment by slug, without realm", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/aldo-ferro/equipment": foreverEquipment,
        });
        const service = new CharacterEquipmentService(blizzard.httpClient);

        const equipment = await service.fetchEquipment(
            "Aldo Ferro",
            "forever",
            "token"
        );

        expect(blizzard.requested[0].searchParams.get("namespace")).toBe(
            "profile-forever-eu"
        );
        expect(equipment.equippedItems).toHaveLength(2);
    });

    it("keeps fetching classic equipment by realm and name", async () => {
        const blizzard = fakeBlizzard({
            "/profile/wow/character/spineshatter/alveric/equipment": {
                equipped_items: [],
            },
        });
        const service = new CharacterEquipmentService(blizzard.httpClient);

        await service.fetchEquipment("alveric", "spineshatter", "token");

        expect(blizzard.requested).toHaveLength(1);
    });

    it("rejects a Forever name without surname without calling Blizzard", async () => {
        const blizzard = fakeBlizzard({});
        const service = new CharacterEquipmentService(blizzard.httpClient);

        await expect(
            service.fetchEquipment("aldo", "forever", "token")
        ).rejects.toThrow(InvalidCharacterNameError);
        expect(blizzard.requested).toHaveLength(0);
    });

    it("never puts the Blizzard token in the error it throws", async () => {
        const service = new CharacterEquipmentService(fakeBlizzard({}).httpClient);

        const error = (await service
            .fetchEquipment("alveric", "spineshatter", "secret-app-token")
            .catch((e: unknown) => e)) as Error;

        expect(error.message).not.toContain("secret-app-token");
    });
});
