import { Hono } from "hono";
import { createRoute } from "@http/hono-adapter";
import type { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";

export function buildRosterRoute(container: Container): Hono {
    const rosterRouter = new Hono();

    rosterRouter.get(
        "/",
        createRoute(
            {
                functionName: "wow-roster",
            },
            async ({ logger }) => {
                const useCase = container.resolve(
                    WOW_TOKENS.GetGuildRosterUseCase
                );

                logger.info("Fetching guild roster for authenticated request");
                const data = await useCase.execute();
                logger.info(
                    `Fetched guild roster with ${data.length} characters`
                );

                return {
                    roster: data,
                    count: data.length,
                };
            }
        )
    );

    return rosterRouter;
}
