import { createRoute } from "@http/hono-adapter";
import { CharacterAvatarController } from "@http/controllers/wow/character-avatar-controller";
import {
    characterAvatarParamsSchema,
    characterAvatarQuerySchema,
    type CharacterAvatarParams,
    type CharacterAvatarQuery,
} from "@http/validators/schemas/wow-routes-schemas";
import type { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";
import { Hono } from "hono";

export function buildCharacterAvatarRoute(container: Container): Hono {
    const characterAvatarRouter = new Hono();

    characterAvatarRouter.get(
        "/:realm/:name",
        createRoute<
            unknown,
            unknown,
            CharacterAvatarQuery,
            CharacterAvatarParams
        >(
            {
                functionName: "character-avatar",
                querySchema: characterAvatarQuerySchema,
                paramsSchema: characterAvatarParamsSchema,
            },
            async (ctx) => {
                const controller = new CharacterAvatarController(
                    container.resolve(WOW_TOKENS.GetCharacterAvatarUseCase)
                );
                return await controller.handle(ctx);
            }
        )
    );

    return characterAvatarRouter;
}
