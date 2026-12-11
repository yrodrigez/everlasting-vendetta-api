import { WowGuildService } from "@infrastructure/external/wow-guild-service";
import type { BattleNetHttpClient } from "@infrastructure/external/battle-net-http-client";
import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";
import { describe, expect, it } from "@jest/globals";
import foreverRoster from "./fixtures/blizzard/forever/guild-roster.json";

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

describe("WowGuildService.getGuildRoster", () => {
    it("reads the Forever roster without realm and gives members their Forever identity", async () => {
        const blizzard = fakeBlizzard({
            "/data/wow/guild/everlasting-vendetta/roster": foreverRoster,
        });
        const service = new WowGuildService(blizzard.httpClient);

        const roster = await service.getGuildRoster(
            "forever",
            "everlasting-vendetta",
            "token"
        );

        expect(blizzard.requested[0].searchParams.get("namespace")).toBe(
            "profile-forever-eu"
        );
        expect(roster.realm).toEqual(FOREVER_REALM);
        expect(roster.members.map((m) => [m.name, m.realm])).toEqual([
            ["Aldo Ferro", FOREVER_REALM],
            ["Bruna Sal", FOREVER_REALM],
        ]);
    });

    it("names Forever members by the Forever guild's ranks", async () => {
        const rosterWithRanks = {
            ...foreverRoster,
            members: [5, 6, 2].map((rank, i) => ({
                ...foreverRoster.members[i % foreverRoster.members.length],
                rank,
            })),
        };
        const blizzard = fakeBlizzard({
            "/data/wow/guild/everlasting-vendetta/roster": rosterWithRanks,
        });
        const service = new WowGuildService(blizzard.httpClient);

        const roster = await service.getGuildRoster(
            "forever",
            "everlasting-vendetta",
            "token"
        );

        expect(roster.members.map((m) => m.rank)).toEqual([
            { id: 5, name: "ALTER", isAlt: true },
            { id: 6, name: "INITIATE", isAlt: false },
            { id: 2, name: "OFFICER", isAlt: false },
        ]);
    });

    it("keeps reading classic rosters by realm", async () => {
        const blizzard = fakeBlizzard({
            "/data/wow/guild/spineshatter/everlasting-vendetta/roster": {
                guild: {
                    id: 1,
                    name: "Everlasting Vendetta",
                    realm: { id: 6412, name: "Spineshatter", slug: "spineshatter" },
                },
                members: [
                    {
                        character: {
                            name: "Alveric",
                            realm: { id: 6412, name: "Spineshatter", slug: "spineshatter" },
                        },
                        rank: 0,
                    },
                ],
            },
        });
        const service = new WowGuildService(blizzard.httpClient);

        const roster = await service.getGuildRoster(
            "spineshatter",
            "everlasting-vendetta",
            "token"
        );

        expect(roster.members.map((m) => m.name)).toEqual(["Alveric"]);
        expect(roster.realm.id).toBe(6412);
    });
});
