import { createRoute } from "@http/hono-adapter";
import { SetSelectedCharacterUseCase } from "@use-cases/set-selected-character-usecase";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod/v3";
import { AuthError } from "@errors/auth-error";

const setSelectedCharacterSchema = z.object({
    characterId: z.number().int().positive().safe(),
});
type SetSelectedCharacterInput = z.infer<typeof setSelectedCharacterSchema>;

export function buildSetSelectedCharacterRoute(
    useCase: SetSelectedCharacterUseCase,
    authMiddleware: MiddlewareHandler
) {
    const setSelectedCharacterRoute = new Hono();

    setSelectedCharacterRoute.post(
        "/",
        authMiddleware,
        createRoute<SetSelectedCharacterInput>(
            {
                functionName: "set-selected-character",
                rawJson: true,
                inputSchema: setSelectedCharacterSchema,
            },
            async ({ user, input }) => {
                if (!user) {
                    throw new AuthError("User not authenticated");
                }
                return useCase.execute(user.userId, input.characterId);
            }
        )
    );

    return setSelectedCharacterRoute;
}
