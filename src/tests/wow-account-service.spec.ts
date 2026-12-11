import WowAccountService from "@infrastructure/external/wow-account-service";
import type { BattleNetHttpClient } from "@infrastructure/external/battle-net-http-client";
import { BlizzardApiError } from "@errors/blizzard-api-error";
import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";
import { describe, expect, it } from "@jest/globals";
import foreverUserProfile from "./fixtures/blizzard/forever/user-profile.json";

const profileWith = (characterName: string, realmSlug: string) => ({
    id: 42,
    wow_accounts: [
        {
            id: 1,
            characters: [
                {
                    id: characterName.length,
                    name: characterName,
                    realm: { slug: realmSlug, name: realmSlug, id: 1 },
                    level: 60,
                },
            ],
        },
    ],
});

type NamespaceReply = { status: number; body?: unknown };

const httpClientAnswering = (
    replies: Record<string, NamespaceReply>
): BattleNetHttpClient =>
    ({
        fetch: async (input: Parameters<typeof fetch>[0]) => {
            const namespace = new URL(String(input)).searchParams.get(
                "namespace"
            )!;
            const { status, body } = replies[namespace];
            return new Response(
                body === undefined ? "Not Found" : JSON.stringify(body),
                { status }
            );
        },
    }) as unknown as BattleNetHttpClient;

const characterNames = (profile: Awaited<
    ReturnType<WowAccountService["getWoWAccount"]>
>) =>
    profile.wow_accounts.flatMap((account) =>
        account.characters.map((character) => character.name)
    );

describe("WowAccountService.getWoWAccount", () => {
    it("returns characters from the other namespaces when one namespace has no profile (404)", async () => {
        const service = new WowAccountService(
            ["profile-classicann-eu", "profile-forever-eu"],
            httpClientAnswering({
                "profile-classicann-eu": {
                    status: 200,
                    body: profileWith("Alveric", "spineshatter"),
                },
                "profile-forever-eu": { status: 404 },
            })
        );

        const profile = await service.getWoWAccount("user-token");

        expect(profile.id).toBe(42);
        expect(characterNames(profile)).toEqual(["Alveric"]);
    });

    it("fails when any namespace answers with an error other than 404", async () => {
        const service = new WowAccountService(
            ["profile-classicann-eu", "profile-forever-eu"],
            httpClientAnswering({
                "profile-classicann-eu": {
                    status: 200,
                    body: profileWith("Alveric", "spineshatter"),
                },
                "profile-forever-eu": { status: 500 },
            })
        );

        await expect(service.getWoWAccount("user-token")).rejects.toThrow(
            BlizzardApiError
        );
    });

    it("fails when no namespace has a profile for the account", async () => {
        const service = new WowAccountService(
            ["profile-classicann-eu", "profile-forever-eu"],
            httpClientAnswering({
                "profile-classicann-eu": { status: 404 },
                "profile-forever-eu": { status: 404 },
            })
        );

        await expect(service.getWoWAccount("user-token")).rejects.toThrow(
            BlizzardApiError
        );
    });

    it("gives Forever characters their full name and the Forever realm", async () => {
        const service = new WowAccountService(
            ["profile-classicann-eu", "profile-forever-eu"],
            httpClientAnswering({
                "profile-classicann-eu": {
                    status: 200,
                    body: profileWith("Alveric", "spineshatter"),
                },
                "profile-forever-eu": { status: 200, body: foreverUserProfile },
            })
        );

        const profile = await service.getWoWAccount("user-token");
        const characters = profile.wow_accounts.flatMap((a) => a.characters);

        expect(characters.map((c) => [c.name, c.realm.slug])).toEqual([
            ["Alveric", "spineshatter"],
            ["Bruna Sal", "forever"],
            ["Ciro Vela", "forever"],
        ]);
        expect(characters[1].realm).toEqual(FOREVER_REALM);
    });
});
