import { createRoute } from "@http/hono-adapter";
import { Hono, type MiddlewareHandler } from "hono";
import type { IMemberRepository } from "@repositories/i-member-repository";
import { AuthError } from "@errors/auth-error";
import { officialCharacter } from "@use-cases/set-selected-character-usecase";

export function buildGetSelectedCharacterRoute(
    repository: IMemberRepository,
    authMiddleware: MiddlewareHandler
) {
    const getSelectedCharacterRoute = new Hono();

    getSelectedCharacterRoute.get(
        "/",
        authMiddleware,
        createRoute(
            {
                functionName: "get-selected-character",
                rawJson: true,
            },
            async ({ user }) => {
                if (!user) {
                    throw new AuthError("User not authenticated");
                }
                const member = await repository.findSelectedByUserId(
                    user.userId
                );
                return member ? officialCharacter(member) : null;
            }
        )
    );

    return getSelectedCharacterRoute;
}
