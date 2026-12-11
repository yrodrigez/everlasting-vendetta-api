import type { HighestGSPort } from "../../../application/ports/gear-score/highest-gs.port";
import { GearScoreResolver } from "../../../application/services/gear-score/gear-score-resolver";
import { ItemService } from "@external/item-service";
import { getEnvironment } from "@infrastructure/environment";
import { GearScoreCacheRepository } from "@infrastructure/repositories/gearscore-cache-repository";
import { HighestGSRepository } from "@infrastructure/repositories/highest-gs-repository";
import { UserRepository } from "@infrastructure/repositories/user-repository";
import type { IGearScoreCacheRepository } from "@repositories/gearscore/i-gearscore-cache-repository";
import type { IItemService } from "@repositories/gearscore/i-item-service";
import type { IUserRepository } from "@repositories/i-user-repository";
import { CalculateGearScoreUseCase } from "@use-cases/calculate-gearscore-usecase";
import { GetCharacterAvatarUseCase } from "@use-cases/get-character-avatar-usecase";
import GetFullCharactersUseCase from "@use-cases/get-full-characters-usecase";
import { GetGuildRosterUseCase } from "@use-cases/get-guild-roster-usecase";
import { GetRealmCharactersUseCase } from "@use-cases/get-realm-characters-usecase";
import { GetUserCharacters } from "@use-cases/get-user-characters";
import { GetUserOauthToken } from "@use-cases/get-user-oauth-token";
import { GetWowCharacterUseCase } from "@use-cases/get-wow-character-usecase";
import { GetWowItemDetailsUseCase } from "@use-cases/get-wow-item-details-usecase";
import { SaveWowAccountUseCase } from "@use-cases/save-wow-account-usecase";
import { SyncWowAccountCharactersUsecase } from "@use-cases/sync-wow-account-characters-usecase";
import { AUTH_TOKENS } from "../auth/auth.container";
import { type Container, createToken } from "../container";
import { EXTERNAL_TOKENS } from "../external/external.container";
import { DATABASE_TOKENS } from "../persistence/database.container";

export const WOW_TOKENS = {
    // Repositories & services (stateless, shared)
    UserRepository: createToken<IUserRepository>("UserRepository"),
    GearScoreCacheRepository: createToken<IGearScoreCacheRepository>(
        "GearScoreCacheRepository"
    ),
    HighestGSRepository: createToken<HighestGSPort>("HighestGSRepository"),
    ItemService: createToken<IItemService>("ItemService"),
    GearScoreResolver: createToken<GearScoreResolver>("GearScoreResolver"),

    // Use cases
    GetGuildRosterUseCase: createToken<GetGuildRosterUseCase>(
        "GetGuildRosterUseCase"
    ),
    GetWowCharacterUseCase: createToken<GetWowCharacterUseCase>(
        "GetWowCharacterUseCase"
    ),
    GetCharacterAvatarUseCase: createToken<GetCharacterAvatarUseCase>(
        "GetCharacterAvatarUseCase"
    ),
    CalculateGearScoreUseCase: createToken<CalculateGearScoreUseCase>(
        "CalculateGearScoreUseCase"
    ),
    GetWowItemDetailsUseCase: createToken<GetWowItemDetailsUseCase>(
        "GetWowItemDetailsUseCase"
    ),
    GetUserCharacters: createToken<GetUserCharacters>("GetUserCharacters"),
    GetRealmCharactersUseCase: createToken<GetRealmCharactersUseCase>(
        "GetRealmCharactersUseCase"
    ),
    GetFullCharactersUseCase: createToken<GetFullCharactersUseCase>(
        "GetFullCharactersUseCase"
    ),
    SaveWowAccountUseCase: createToken<SaveWowAccountUseCase>(
        "SaveWowAccountUseCase"
    ),
    SyncWowAccountCharactersUseCase:
        createToken<SyncWowAccountCharactersUsecase>(
            "SyncWowAccountCharactersUseCase"
        ),
    GetUserOauthToken: createToken<GetUserOauthToken>("GetUserOauthToken"),
} as const;

export function registerWowDependencies(container: Container): void {
    container.singleton(
        WOW_TOKENS.UserRepository,
        (c) => new UserRepository(c.resolve(DATABASE_TOKENS.SupabaseClient))
    );
    container.singleton(
        WOW_TOKENS.GearScoreCacheRepository,
        (c) =>
            new GearScoreCacheRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient)
            )
    );
    container.singleton(
        WOW_TOKENS.HighestGSRepository,
        (c) =>
            new HighestGSRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient),
                c.resolve(DATABASE_TOKENS.RedisStore)
            )
    );
    container.singleton(
        WOW_TOKENS.ItemService,
        (c) =>
            new ItemService(
                c.resolve(DATABASE_TOKENS.SupabaseClient),
                undefined,
                c.resolve(DATABASE_TOKENS.RedisStore)
            )
    );
    container.singleton(
        WOW_TOKENS.GearScoreResolver,
        (c) =>
            new GearScoreResolver(
                c.resolve(WOW_TOKENS.GearScoreCacheRepository),
                c.resolve(WOW_TOKENS.ItemService),
                c.resolve(WOW_TOKENS.HighestGSRepository)
            )
    );

    // Use cases are transient: some hold a per-instance p-limit, and a shared
    // instance would turn that per-request concurrency cap into a global one.
    container.transient(WOW_TOKENS.GetGuildRosterUseCase, (c) => {
        const environment = getEnvironment();
        return new GetGuildRosterUseCase(
            c.resolve(EXTERNAL_TOKENS.WowGuildService),
            c.resolve(AUTH_TOKENS.MemberRepository),
            c.resolve(EXTERNAL_TOKENS.WowCharacterService),
            c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository),
            environment.currentRealms.map((realm) => ({ slug: realm.slug })),
            environment.guildNames
        );
    });
    container.transient(
        WOW_TOKENS.GetWowCharacterUseCase,
        (c) =>
            new GetWowCharacterUseCase(
                c.resolve(AUTH_TOKENS.MemberRepository),
                c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository),
                c.resolve(EXTERNAL_TOKENS.WowCharacterService)
            )
    );
    container.transient(
        WOW_TOKENS.GetCharacterAvatarUseCase,
        (c) =>
            new GetCharacterAvatarUseCase(
                c.resolve(AUTH_TOKENS.MemberRepository),
                c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository),
                c.resolve(EXTERNAL_TOKENS.WowCharacterService)
            )
    );
    container.transient(
        WOW_TOKENS.CalculateGearScoreUseCase,
        (c) =>
            new CalculateGearScoreUseCase(
                c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository),
                c.resolve(EXTERNAL_TOKENS.CharacterEquipmentService),
                c.resolve(WOW_TOKENS.GearScoreResolver)
            )
    );
    container.transient(
        WOW_TOKENS.GetWowItemDetailsUseCase,
        (c) =>
            new GetWowItemDetailsUseCase(
                c.resolve(WOW_TOKENS.ItemService),
                c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository)
            )
    );
    container.transient(
        WOW_TOKENS.GetUserCharacters,
        (c) =>
            new GetUserCharacters(
                c.resolve(WOW_TOKENS.UserRepository),
                c.resolve(EXTERNAL_TOKENS.WowCharacterService)
            )
    );
    container.transient(
        WOW_TOKENS.GetRealmCharactersUseCase,
        (c) =>
            new GetRealmCharactersUseCase(
                c.resolve(EXTERNAL_TOKENS.WowAccountService)
            )
    );
    container.transient(
        WOW_TOKENS.GetFullCharactersUseCase,
        (c) =>
            new GetFullCharactersUseCase(
                c.resolve(EXTERNAL_TOKENS.WowCharacterService)
            )
    );
    container.transient(
        WOW_TOKENS.SaveWowAccountUseCase,
        (c) =>
            new SaveWowAccountUseCase(
                c.resolve(AUTH_TOKENS.WowAccountRepository),
                c.resolve(EXTERNAL_TOKENS.BlizzardOauthService)
            )
    );
    container.transient(
        WOW_TOKENS.SyncWowAccountCharactersUseCase,
        (c) =>
            new SyncWowAccountCharactersUsecase(
                c.resolve(AUTH_TOKENS.MemberRepository)
            )
    );
    container.transient(
        WOW_TOKENS.GetUserOauthToken,
        (c) =>
            new GetUserOauthToken(
                c.resolve(AUTH_TOKENS.AuthRepository),
                c.resolve(AUTH_TOKENS.JwtTokenGenerator)
            )
    );
}
