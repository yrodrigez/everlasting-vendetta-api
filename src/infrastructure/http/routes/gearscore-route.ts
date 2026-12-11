import { Hono } from "hono";
import { createRoute } from "@http/hono-adapter";
import {
    calculateGearScoreSchema,
    CalculateGearScoreInput,
    anonTokenHeadersSchema,
    CalculateGearScoreHeaders,
} from "@http/validators/schemas/gearscore-schema";
import { createAuthMiddleware } from "@http/middleware/auth.middleware";
import { AUTH_TOKENS } from "@infrastructure/di/auth/auth.container";
import type { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";

export function buildGearscoreRoutes(container: Container): Hono {
    const gearscoreRoutes = new Hono();

    gearscoreRoutes.post(
        createAuthMiddleware(container.resolve(AUTH_TOKENS.JwtTokenGenerator)),
        createRoute<
            CalculateGearScoreInput,
            unknown,
            unknown,
            unknown,
            CalculateGearScoreHeaders
        >(
            {
                functionName: "calculate-gearscore",
                inputSchema: calculateGearScoreSchema,
                headersSchema: anonTokenHeadersSchema,
            },
            async ({ input }) => {
                const calculateGearScoreUseCase = container.resolve(
                    WOW_TOKENS.CalculateGearScoreUseCase
                );

                const gearScores = await calculateGearScoreUseCase.execute({
                    characters: input.characters,
                    forceRefresh: input.forceRefresh,
                });

                return {
                    success: true,
                    data: gearScores,
                };
            }
        )
    );

    return gearscoreRoutes;
}
