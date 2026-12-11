import { describe, expect, it, jest } from "@jest/globals";

// ESM-only packages that ts-jest (CJS) cannot load; behaviour is irrelevant here.
jest.mock("p-limit", () => ({
    __esModule: true,
    default: () => async (fn: () => Promise<unknown>) => fn(),
}));
jest.mock("jose", () => ({}));
import type { DatabaseClient } from "@database/database-client-factory";
import type { SQLDatabaseClientFactory } from "@database/sql/sql-database-client-factory";
import { AUTH_TOKENS } from "@infrastructure/di/auth/auth.container";
import { Container, type Token } from "@infrastructure/di/container";
import { registerExternalDependencies } from "@infrastructure/di/external/external.container";
import { DATABASE_TOKENS } from "@infrastructure/di/persistence/database.container";
import {
    RAID_TOKENS,
    registerRaidDependencies,
} from "@infrastructure/di/raid/raid.container";
import {
    WOW_TOKENS,
    registerWowDependencies,
} from "@infrastructure/di/wow/wow.container";
import type { IAuthRepository } from "@repositories/i-auth-repository";
import type { IMemberRepository } from "@repositories/i-member-repository";
import type { IWowAccountRepository } from "@repositories/i-wow-account-repository";
import type { ITokenService } from "@domain/services/i-token-service";
import type { StorePort } from "../application/ports/store/store.port";

function buildContainer(): Container {
    const container = new Container();
    container.singleton(DATABASE_TOKENS.SupabaseClient, () => ({}) as DatabaseClient);
    container.singleton(
        DATABASE_TOKENS.PostgresSQLClient,
        () => ({}) as SQLDatabaseClientFactory
    );
    container.singleton(DATABASE_TOKENS.RedisStore, () => ({}) as StorePort);
    container.singleton(AUTH_TOKENS.MemberRepository, () => ({}) as IMemberRepository);
    container.singleton(AUTH_TOKENS.AuthRepository, () => ({}) as IAuthRepository);
    container.singleton(
        AUTH_TOKENS.WowAccountRepository,
        () => ({}) as IWowAccountRepository
    );
    container.singleton(AUTH_TOKENS.JwtTokenGenerator, () => ({}) as ITokenService);

    registerExternalDependencies(container);
    registerWowDependencies(container);
    registerRaidDependencies(container);
    return container;
}

const USE_CASE_TOKENS: [string, Token<unknown>][] = [
    ["GetGuildRosterUseCase", WOW_TOKENS.GetGuildRosterUseCase],
    ["GetWowCharacterUseCase", WOW_TOKENS.GetWowCharacterUseCase],
    ["GetCharacterAvatarUseCase", WOW_TOKENS.GetCharacterAvatarUseCase],
    ["CalculateGearScoreUseCase", WOW_TOKENS.CalculateGearScoreUseCase],
    ["GetWowItemDetailsUseCase", WOW_TOKENS.GetWowItemDetailsUseCase],
    ["GetUserCharacters", WOW_TOKENS.GetUserCharacters],
    ["GetRealmCharactersUseCase", WOW_TOKENS.GetRealmCharactersUseCase],
    ["GetFullCharactersUseCase", WOW_TOKENS.GetFullCharactersUseCase],
    ["SaveWowAccountUseCase", WOW_TOKENS.SaveWowAccountUseCase],
    ["SyncWowAccountCharactersUseCase", WOW_TOKENS.SyncWowAccountCharactersUseCase],
    ["GetUserOauthToken", WOW_TOKENS.GetUserOauthToken],
    [
        "CalculateResetRaidReadinessScoreUseCase",
        RAID_TOKENS.CalculateResetRaidReadinessScoreUseCase,
    ],
];

describe("WoW and raid containers", () => {
    it.each(USE_CASE_TOKENS)(
        "%s resolves with all its dependencies, as a fresh instance per resolve",
        (_name, token) => {
            const container = buildContainer();

            const first = container.resolve(token);

            expect(first).toBeDefined();
            expect(container.resolve(token)).not.toBe(first);
        }
    );

    it("shares the gear score resolver and repositories as singletons", () => {
        const container = buildContainer();

        expect(container.resolve(WOW_TOKENS.GearScoreResolver)).toBe(
            container.resolve(WOW_TOKENS.GearScoreResolver)
        );
        expect(container.resolve(WOW_TOKENS.ItemService)).toBe(
            container.resolve(WOW_TOKENS.ItemService)
        );
    });
});
