import { createRoute } from "@http/hono-adapter";
import { createAuthMiddleware } from "@http/middleware/auth.middleware";
import { AUTH_TOKENS } from "@infrastructure/di/auth/auth.container";
import type { Container } from "@infrastructure/di/container";
import { RAID_TOKENS } from "@infrastructure/di/raid/raid.container";
import { Hono } from "hono";
import { z } from "zod/v3";

const resetRrsParamsSchema = z.object({
    id: z.string().min(1),
});

type ResetRrsParams = z.infer<typeof resetRrsParamsSchema>;

export function buildCalculateResetRaidReadinessScoreRoute(
    container: Container
): Hono {
    const calculateResetRaidReadinessScoreRoute = new Hono();

    calculateResetRaidReadinessScoreRoute.post(
        "/:id/rrs",
        createAuthMiddleware(container.resolve(AUTH_TOKENS.JwtTokenGenerator)),
        createRoute<unknown, unknown, unknown, ResetRrsParams>(
            {
                functionName: "calculate-reset-raid-readiness-score",
                paramsSchema: resetRrsParamsSchema,
            },
            async ({ params }) => {
                const useCase = container.resolve(
                    RAID_TOKENS.CalculateResetRaidReadinessScoreUseCase
                );
                return useCase.execute({ resetId: params.id });
            }
        )
    );

    return calculateResetRaidReadinessScoreRoute;
}
