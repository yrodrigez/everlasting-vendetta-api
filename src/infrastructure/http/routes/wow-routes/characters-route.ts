import { AuthError } from "@errors/auth-error";
import { TokenNotFoundError } from "@errors/blizzard-token-errors";
import { UserRepositoryError } from "@errors/user-repository-error";
import { createRoute } from "@http/hono-adapter";
import { authenticatedUserMiddleware } from "@http/middleware/auth.middleware";
import {
    UserCharactersQuery,
    userCharactersQuerySchema,
} from "@http/validators/schemas/wow-routes-schemas";
import { Hono } from "hono";
import type { Container } from "@infrastructure/di/container";
import { EXTERNAL_TOKENS } from "@infrastructure/di/external/external.container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";
import { createLogger } from "@infrastructure/logging";

const logger = createLogger("CharacterRoutes");

export function buildUserCharactersRoute(container: Container): Hono {
    const characterRoutes = new Hono();

    characterRoutes.get(
        "/",
        authenticatedUserMiddleware,
        createRoute<unknown, unknown, UserCharactersQuery>(
            {
                functionName: "user-characters",
                querySchema: userCharactersQuerySchema,
            },
            async ({ query, user }) => {
                try {
                    const realmSlug = query.realmSlug || "living-flame";

                    const blizzardTokenRepository = container.resolve(
                        EXTERNAL_TOKENS.BlizzardTokenRepository
                    );

                    // Get generic Blizzard token for API calls
                    let blizzardToken;
                    try {
                        blizzardToken =
                            await blizzardTokenRepository.getCurrentToken();
                    } catch (error) {
                        logger.error("Failed to get Blizzard token", error);
                        throw new TokenNotFoundError(
                            "Unable to authenticate with Blizzard API. Please try again later."
                        );
                    }

                    const getUserCharacters = container.resolve(
                        WOW_TOKENS.GetUserCharacters
                    );
                    const userId = user?.userId;
                    if (!userId) {
                        throw new AuthError("Unauthorized: User ID not found");
                    }
                    const characters = await getUserCharacters.execute({
                        userId: userId,
                        realmSlug,
                        accessToken: blizzardToken.access_token,
                    });

                    return { characters };
                } catch (error) {
                    logger.error("Error in user-characters route", error);

                    // Handle specific error types
                    if (error instanceof AuthError) {
                        throw error; // Re-throw with original status code
                    }

                    if (error instanceof UserRepositoryError) {
                        throw new UserRepositoryError(
                            "Failed to fetch user characters from database"
                        );
                    }

                    if (error instanceof TokenNotFoundError) {
                        throw error;
                    }

                    // Generic error fallback
                    throw new Error(
                        `Failed to fetch user characters: ${(error as Error).message}`
                    );
                }
            }
        )
    );

    return characterRoutes;
}
