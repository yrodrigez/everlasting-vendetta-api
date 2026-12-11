import type { IWowGuildService } from "@domain/services/i-wow-guild-service";
import { BattleNetHttpClient } from "@external/battle-net-http-client";
import { BlizzardOauthService } from "@external/blizzard-oauth-service";
import { CharacterEquipmentService } from "@external/character-equipment-service";
import WowAccountService from "@external/wow-account-service";
import { WowCharacterService } from "@external/wow-character-service";
import { WowGuildService } from "@external/wow-guild-service";
import { getEnvironment } from "@infrastructure/environment";
import { InMemorySlidingWindowRateLimiter } from "@infrastructure/rate-limiter/in-memory-sliding-window-rate-limiter";
import { BlizzardTokenRepository } from "@infrastructure/repositories/blizzard-token-repository";
import type { ICharacterEquipmentService } from "@repositories/gearscore/i-character-equipment-service";
import type ITokenRepository from "@repositories/i-token-repository";
import type { IWowAccountService } from "@repositories/i-wow-account-service";
import type { IWowCharacterService } from "@repositories/i-wow-character-service";
import { type Container, createToken } from "../container";
import { DATABASE_TOKENS } from "../persistence/database.container";

/**
 * Blizzard / Battle.net integrations.
 *
 * Every service shares the single BattleNetHttpClient so the rate limiter
 * (Blizzard API quotas) is enforced globally, not per request.
 */
export const EXTERNAL_TOKENS = {
    BattleNetHttpClient: createToken<BattleNetHttpClient>(
        "BattleNetHttpClient"
    ),
    BlizzardOauthService: createToken<BlizzardOauthService>(
        "BlizzardOauthService"
    ),
    BlizzardTokenRepository: createToken<ITokenRepository>(
        "BlizzardTokenRepository"
    ),
    WowCharacterService: createToken<IWowCharacterService>(
        "WowCharacterService"
    ),
    WowGuildService: createToken<IWowGuildService>("WowGuildService"),
    WowAccountService: createToken<IWowAccountService>("WowAccountService"),
    CharacterEquipmentService: createToken<ICharacterEquipmentService>(
        "CharacterEquipmentService"
    ),
} as const;

export function registerExternalDependencies(container: Container): void {
    container.singleton(EXTERNAL_TOKENS.BattleNetHttpClient, () => {
        const limiter = new InMemorySlidingWindowRateLimiter({
            limits: [
                { limit: 90, interval: 1_000 },
                { limit: 34_000, interval: 3_600_000 },
            ],
            maxConcurrent: 20,
        });

        return new BattleNetHttpClient(limiter);
    });

    container.singleton(
        EXTERNAL_TOKENS.BlizzardOauthService,
        (c) =>
            new BlizzardOauthService(
                c.resolve(EXTERNAL_TOKENS.BattleNetHttpClient)
            )
    );
    container.singleton(
        EXTERNAL_TOKENS.BlizzardTokenRepository,
        (c) =>
            new BlizzardTokenRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient),
                c.resolve(EXTERNAL_TOKENS.BlizzardOauthService)
            )
    );
    container.singleton(
        EXTERNAL_TOKENS.WowCharacterService,
        (c) =>
            new WowCharacterService(
                c.resolve(EXTERNAL_TOKENS.BattleNetHttpClient)
            )
    );
    container.singleton(
        EXTERNAL_TOKENS.WowGuildService,
        (c) =>
            new WowGuildService(c.resolve(EXTERNAL_TOKENS.BattleNetHttpClient))
    );
    container.singleton(
        EXTERNAL_TOKENS.WowAccountService,
        (c) =>
            new WowAccountService(
                getEnvironment().profileNamespaces,
                c.resolve(EXTERNAL_TOKENS.BattleNetHttpClient)
            )
    );
    container.singleton(
        EXTERNAL_TOKENS.CharacterEquipmentService,
        (c) =>
            new CharacterEquipmentService(
                c.resolve(EXTERNAL_TOKENS.BattleNetHttpClient)
            )
    );
}
