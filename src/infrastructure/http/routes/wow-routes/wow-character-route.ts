import { createRoute } from "@http/hono-adapter";
import { WowCharacterController } from "@http/controllers/wow/wow-character-controller";
import {
    characterProfileResourceParamsSchema,
    type CharacterProfileResourceParams,
    wowCharacterParamsSchema,
    wowCharacterQuerySchema,
    type WowCharacterParams,
    type WowCharacterQuery,
} from "@http/validators/schemas/wow-routes-schemas";
import type { Container } from "@infrastructure/di/container";
import { EXTERNAL_TOKENS } from "@infrastructure/di/external/external.container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";
import { Hono } from "hono";
import { characterNameFromSlug } from "@domain/entities/wow/character-name";

export function buildWowCharacterRoute(container: Container): Hono {
    const wowCharacterRouter = new Hono();

    wowCharacterRouter.get(
        "/:realm/:name/equipment",
        createRoute<unknown, unknown, unknown, WowCharacterParams>(
            {
                functionName: "wow-character-equipment",
                paramsSchema: wowCharacterParamsSchema,
            },
            async ({ params }) => {
                const tokenRepository = container.resolve(
                    EXTERNAL_TOKENS.BlizzardTokenRepository
                );
                const equipmentService = container.resolve(
                    EXTERNAL_TOKENS.CharacterEquipmentService
                );
                const token = await tokenRepository.getCurrentToken();

                return equipmentService.fetchEquipment(
                    params.name.toLowerCase(),
                    params.realm.toLowerCase(),
                    token.access_token
                );
            }
        )
    );

    // Blizzard character resources as Blizzard sends them, so the frontend
    // never calls Blizzard directly.
    wowCharacterRouter.get(
        "/:realm/:name/profile/:resource",
        createRoute<unknown, unknown, unknown, CharacterProfileResourceParams>(
            {
                functionName: "wow-character-profile-resource",
                paramsSchema: characterProfileResourceParamsSchema,
            },
            async ({ params }) => {
                const tokenRepository = container.resolve(
                    EXTERNAL_TOKENS.BlizzardTokenRepository
                );
                const characterService = container.resolve(
                    EXTERNAL_TOKENS.WowCharacterService
                );
                const token = await tokenRepository.getCurrentToken();
                const realm = params.realm.toLowerCase();

                return characterService.getCharacterProfileResource(
                    realm,
                    characterNameFromSlug(realm, params.name),
                    params.resource,
                    token.access_token
                );
            }
        )
    );

    wowCharacterRouter.get(
        "/:realm/:name",
        createRoute<unknown, unknown, WowCharacterQuery, WowCharacterParams>(
            {
                functionName: "wow-character",
                querySchema: wowCharacterQuerySchema,
                paramsSchema: wowCharacterParamsSchema,
            },
            async (ctx) => {
                const controller = new WowCharacterController(
                    container.resolve(WOW_TOKENS.GetWowCharacterUseCase)
                );
                return controller.handle(ctx);
            }
        )
    );

    return wowCharacterRouter;
}
