import { describe, expect, it } from "@jest/globals";
import type { DatabaseClient } from "@database/database-client-factory";
import { BattleNetHttpClient } from "@external/battle-net-http-client";
import { BlizzardOauthService } from "@external/blizzard-oauth-service";
import { CharacterEquipmentService } from "@external/character-equipment-service";
import WowAccountService from "@external/wow-account-service";
import { WowCharacterService } from "@external/wow-character-service";
import { WowGuildService } from "@external/wow-guild-service";
import { Container, type Token } from "@infrastructure/di/container";
import {
    EXTERNAL_TOKENS,
    registerExternalDependencies,
} from "@infrastructure/di/external/external.container";
import { DATABASE_TOKENS } from "@infrastructure/di/persistence/database.container";
import { BlizzardTokenRepository } from "@infrastructure/repositories/blizzard-token-repository";

function buildContainer(): Container {
    const container = new Container();
    container.singleton(
        DATABASE_TOKENS.SupabaseClient,
        () => ({}) as DatabaseClient
    );
    registerExternalDependencies(container);
    return container;
}

const httpClientOf = (service: unknown) =>
    (service as { httpClient: BattleNetHttpClient }).httpClient;

describe("External (Blizzard) container", () => {
    it("registers a single BattleNetHttpClient", () => {
        const container = buildContainer();

        const client = container.resolve(EXTERNAL_TOKENS.BattleNetHttpClient);

        expect(client).toBeInstanceOf(BattleNetHttpClient);
        expect(container.resolve(EXTERNAL_TOKENS.BattleNetHttpClient)).toBe(
            client
        );
    });

    type ServiceCase = [string, Token<unknown>, abstract new (...args: never[]) => unknown];

    it.each<ServiceCase>([
        ["BlizzardOauthService", EXTERNAL_TOKENS.BlizzardOauthService, BlizzardOauthService],
        ["WowCharacterService", EXTERNAL_TOKENS.WowCharacterService, WowCharacterService],
        ["WowGuildService", EXTERNAL_TOKENS.WowGuildService, WowGuildService],
        ["WowAccountService", EXTERNAL_TOKENS.WowAccountService, WowAccountService],
        ["CharacterEquipmentService", EXTERNAL_TOKENS.CharacterEquipmentService, CharacterEquipmentService],
    ])(
        "%s is a singleton that shares the BattleNetHttpClient (global rate limit)",
        (_name, token, type) => {
            const container = buildContainer();
            const sharedClient = container.resolve(
                EXTERNAL_TOKENS.BattleNetHttpClient
            );

            const service = container.resolve(token);

            expect(service).toBeInstanceOf(type);
            expect(container.resolve(token)).toBe(service);
            expect(httpClientOf(service)).toBe(sharedClient);
        }
    );

    it("BlizzardTokenRepository is a singleton", () => {
        const container = buildContainer();

        const repository = container.resolve(
            EXTERNAL_TOKENS.BlizzardTokenRepository
        );

        expect(repository).toBeInstanceOf(BlizzardTokenRepository);
        expect(container.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository)).toBe(
            repository
        );
    });
});
