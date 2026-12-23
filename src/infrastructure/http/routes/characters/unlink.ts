import { createRoute } from "@http/hono-adapter";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod/v3";
import { AuthError } from "@errors/auth-error";
import { createLogger } from "@infrastructure/logging";
import type { IMemberRepository } from "@repositories/i-member-repository";

const unlinkSchema = z.object({
    characterId: z.number().int().positive().safe(),
});

type UnlinkInput = z.infer<typeof unlinkSchema>;

const logger = createLogger("character-unlink-route");

export function buildCharacterUnlinkRoute(
    memberRepository: IMemberRepository,
    authMiddleware: MiddlewareHandler
) {
    const characterUnlinkRoute = new Hono();

    characterUnlinkRoute.post(
        "/",
        authMiddleware,
        createRoute<UnlinkInput>(
            {
                functionName: "unlink-character",
                inputSchema: unlinkSchema,
            },
            async ({ input: { characterId }, c }) => {
                const user = c.get("user");
                if (!user) {
                    throw new AuthError("User not authenticated");
                }

                const currentUserId = user.userId;
                const unlinked = await memberRepository.unlinkCharacter(
                    currentUserId,
                    characterId
                );
                if (!unlinked) {
                    throw new AuthError(
                        "Character not found",
                        "CHARACTER_NOT_FOUND",
                        404
                    );
                }
                logger.info(
                    `Character ${characterId} unlinked from user ${currentUserId}`
                );

                // Return updated linked characters
                const remainingCharacters =
                    await memberRepository.findAllByUserId(currentUserId);

                return {
                    success: true,
                    message: "Character unlinked successfully",
                    linkedCharacters: remainingCharacters.map((m) => ({
                        id: m.character.id,
                        name: m.character.name,
                        realm: m.character.realm.name,
                        realmSlug: m.character.realm.slug,
                        class:
                            m.character.playable_class.name ||
                            m.character.character_class.name,
                        level: m.character.level,
                        avatar: m.character.avatar,
                        linkedAt: m.created_at?.toISOString(),
                        registrationSource: m.registrationSource,
                    })),
                };
            }
        )
    );

    return characterUnlinkRoute;
}
