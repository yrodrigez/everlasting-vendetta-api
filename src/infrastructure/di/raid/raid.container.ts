import { CharacterReliabilityRepository } from "@infrastructure/repositories/character-reliability.repository";
import { RaidResetParticipantsRepository } from "@infrastructure/repositories/raid-reset-participants.repository";
import { RaidResetsRepository } from "@infrastructure/repositories/raid-resets.repository";
import { UserRegistrationWeeksRepository } from "@infrastructure/repositories/user-registration-weeks.repository";
import { RaidReadinessScoreCalculatorService } from "@infrastructure/services/raid-reliability-calculator.service";
import { CalculateResetRaidReadinessScoreUseCase } from "@use-cases/calculate-reset-raid-readiness-score.usecase";
import { type Container, createToken } from "../container";
import { EXTERNAL_TOKENS } from "../external/external.container";
import { DATABASE_TOKENS } from "../persistence/database.container";
import { WOW_TOKENS } from "../wow/wow.container";

export const RAID_TOKENS = {
    RaidResetsRepository: createToken<RaidResetsRepository>(
        "RaidResetsRepository"
    ),
    CharacterReliabilityRepository: createToken<CharacterReliabilityRepository>(
        "CharacterReliabilityRepository"
    ),
    RaidResetParticipantsRepository:
        createToken<RaidResetParticipantsRepository>(
            "RaidResetParticipantsRepository"
        ),
    UserRegistrationWeeksRepository:
        createToken<UserRegistrationWeeksRepository>(
            "UserRegistrationWeeksRepository"
        ),
    RaidReadinessScoreCalculator:
        createToken<RaidReadinessScoreCalculatorService>(
            "RaidReadinessScoreCalculator"
        ),
    CalculateResetRaidReadinessScoreUseCase:
        createToken<CalculateResetRaidReadinessScoreUseCase>(
            "CalculateResetRaidReadinessScoreUseCase"
        ),
} as const;

export function registerRaidDependencies(container: Container): void {
    container.singleton(
        RAID_TOKENS.RaidResetsRepository,
        (c) => new RaidResetsRepository(c.resolve(DATABASE_TOKENS.SupabaseClient))
    );
    container.singleton(
        RAID_TOKENS.CharacterReliabilityRepository,
        (c) =>
            new CharacterReliabilityRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient)
            )
    );
    container.singleton(
        RAID_TOKENS.RaidResetParticipantsRepository,
        (c) =>
            new RaidResetParticipantsRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient)
            )
    );
    container.singleton(
        RAID_TOKENS.UserRegistrationWeeksRepository,
        (c) =>
            new UserRegistrationWeeksRepository(
                c.resolve(DATABASE_TOKENS.SupabaseClient)
            )
    );
    container.singleton(
        RAID_TOKENS.RaidReadinessScoreCalculator,
        () => new RaidReadinessScoreCalculatorService()
    );

    // Transient: holds a per-instance p-limit for equipment fetches.
    container.transient(
        RAID_TOKENS.CalculateResetRaidReadinessScoreUseCase,
        (c) =>
            new CalculateResetRaidReadinessScoreUseCase(
                c.resolve(RAID_TOKENS.RaidResetsRepository),
                c.resolve(EXTERNAL_TOKENS.CharacterEquipmentService),
                c.resolve(RAID_TOKENS.CharacterReliabilityRepository),
                c.resolve(RAID_TOKENS.RaidResetParticipantsRepository),
                c.resolve(RAID_TOKENS.RaidReadinessScoreCalculator),
                c.resolve(EXTERNAL_TOKENS.BlizzardTokenRepository),
                c.resolve(EXTERNAL_TOKENS.WowGuildService),
                c.resolve(RAID_TOKENS.UserRegistrationWeeksRepository),
                c.resolve(WOW_TOKENS.HighestGSRepository),
                c.resolve(WOW_TOKENS.GearScoreResolver)
            )
    );
}
