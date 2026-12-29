import type { GearScoreColor } from "@entities/gearscore/gear-score";

export type HighestGS = {
    characterName: string;
    realmSlug: string;
    createdAt: Date;
    updatedAt: Date;
    details: {
        gs: number;
        hash: string;
        color: GearScoreColor;
        isFullEnchanted: boolean;
        isFullyGemmed: boolean;
        /** Formula the gs was calculated with; missing on scores from formula 1. */
        formulaVersion?: number;
    };
};

export interface HighestGSPort {
    getHighestGS(
        characterName: string,
        realmSlug: string,
        forceRefresh?: boolean
    ): Promise<HighestGS | null>;
    saveHighestGS(gs: HighestGS): Promise<HighestGS>;
}
