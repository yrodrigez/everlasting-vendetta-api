import { AuthError } from "@errors/auth-error";
import { createRoute } from "@http/hono-adapter";
import type { IMemberRepository } from "@repositories/i-member-repository";
import { updateCharacterRole } from "@use-cases/set-selected-character-usecase";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod/v3";

const roleSchema = z.object({
    characterId: z.number().int().positive().safe(),
    selectedRole: z.enum([
        "tank",
        "healer",
        "dps",
        "rdps",
        "tank-healer",
        "tank-dps",
        "healer-dps",
        "tank-rdps",
        "healer-rdps",
    ]),
});

export function buildCharacterRoleRoute(
    repository: IMemberRepository,
    authMiddleware: MiddlewareHandler
) {
    return new Hono().post(
        "/",
        authMiddleware,
        createRoute<z.infer<typeof roleSchema>>(
            {
                functionName: "set-character-role",
                inputSchema: roleSchema,
                rawJson: true,
            },
            async ({ user, input }) => {
                if (!user) throw new AuthError("User not authenticated");
                return updateCharacterRole(
                    repository,
                    user.userId,
                    input.characterId,
                    input.selectedRole
                );
            }
        )
    );
}
