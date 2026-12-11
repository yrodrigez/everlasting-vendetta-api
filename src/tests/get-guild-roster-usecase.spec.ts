import { describe, expect, it, jest } from "@jest/globals";

jest.mock("p-limit", () => ({
    __esModule: true,
    default: () => async (fn: () => Promise<unknown>) => fn(),
}));

import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";
import { WoWCharacter } from "@entities/wow/wow-character";
import type { IMemberRepository } from "@repositories/i-member-repository";
import type ITokenRepository from "@repositories/i-token-repository";
import type { IWowCharacterService } from "@repositories/i-wow-character-service";
import { GetGuildRosterUseCase } from "@use-cases/get-guild-roster-usecase";
import type { IWowGuildService } from "src/domain/services/i-wow-guild-service";

const character = (id: number, name: string, level: number) =>
    new WoWCharacter(
        id,
        0,
        name,
        { ...FOREVER_REALM },
        level,
        0,
        { id: 0, name: "Warrior" },
        { id: 1, name: "Warrior" },
        "HORDE",
        { id: 9, name: "Everlasting Vendetta", rank: 0 },
        "avatar.jpg"
    );

function rosterUseCase(stored: unknown[]) {
    const wowGuildService = {
        getGuildRoster: jest.fn(async () => ({
            id: "9",
            name: "Everlasting Vendetta",
            realm: { ...FOREVER_REALM },
            faction: "Horde",
            membersCount: 2,
            members: [
                {
                    key: { href: "" },
                    name: "Aldo Ferro",
                    realm: { ...FOREVER_REALM },
                    rank: { id: 5, name: "ALTER", isAlt: true },
                },
                {
                    key: { href: "" },
                    name: "Bruna Sal",
                    realm: { ...FOREVER_REALM },
                    rank: { id: 2, name: "OFFICER", isAlt: false },
                },
            ],
        })),
    } as unknown as IWowGuildService;
    const memberRepository = {
        findAllByRealmSlugAndNames: jest.fn(async () => stored),
        upsertMany: jest.fn(async () => undefined),
    } as unknown as IMemberRepository;
    const wowCharacterService = {
        getCharacterWithAvatar: jest.fn(async () => character(1, "Aldo Ferro", 45)),
    } as unknown as IWowCharacterService;
    const tokenRepository = {
        getCurrentToken: jest.fn(async () => ({ access_token: "token" })),
    } as unknown as ITokenRepository;

    return new GetGuildRosterUseCase(
        wowGuildService,
        memberRepository,
        wowCharacterService,
        tokenRepository,
        [{ slug: "forever" }],
        ["everlasting-vendetta"]
    );
}

describe("GetGuildRosterUseCase", () => {
    it("gives every roster member the guild rank the realm's guild set", async () => {
        const storedOfficer = {
            wowAccountId: 0,
            updated_at: new Date(),
            created_at: new Date(),
            character: character(2, "Bruna Sal", 52).toJSON(),
        };

        const roster = await rosterUseCase([storedOfficer]).execute();

        const ranks = Object.fromEntries(
            roster.map((member) => [member.name, member.guildRank])
        );
        expect(ranks).toEqual({
            "Aldo Ferro": { id: 5, name: "ALTER", isAlt: true },
            "Bruna Sal": { id: 2, name: "OFFICER", isAlt: false },
        });
    });
});
