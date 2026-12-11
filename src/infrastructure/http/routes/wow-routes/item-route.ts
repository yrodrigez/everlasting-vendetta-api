import { createRoute } from "@http/hono-adapter";
import {
    WowItemParams,
    wowItemParamsSchema,
    wowItemQuerySchema,
    type WowItemQuery,
} from "@http/validators/schemas/wow-routes-schemas";
import type { GetWowItemDetailsOutput } from "@use-cases/get-wow-item-details-usecase";
import { Hono } from "hono";
import type { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";

export function buildWowItemRoute(container: Container): Hono {
    const wowItemRouter = new Hono();

    wowItemRouter.get(
        "/:itemId",
        createRoute<
            unknown,
            GetWowItemDetailsOutput,
            WowItemQuery,
            WowItemParams
        >(
            {
                functionName: "wow-item",
                querySchema: wowItemQuerySchema,
                paramsSchema: wowItemParamsSchema,
            },
            async ({ query, params }) => {
                const itemId = params.itemId;
                if (!Number.isFinite(itemId) || itemId <= 0) {
                    throw new Error(
                        "Invalid itemId parameter provided: " + itemId
                    );
                }

                if (itemId === 999999) {
                    return {
                        itemIconUrl:
                            "https://wow.zamimg.com/images/wow/icons/medium/inventoryslot_empty.jpg",
                        itemDetails: {
                            id: itemId,
                            name: "Unknown Item",
                            tooltip: "",
                            icon: "https://wow.zamimg.com/images/wow/icons/medium/inventoryslot_empty.jpg",
                            icons: {
                                small: "https://wow.zamimg.com/images/wow/icons/small/inventoryslot_empty.jpg",
                                medium: "https://wow.zamimg.com/images/wow/icons/medium/inventoryslot_empty.jpg",
                                large: "https://wow.zamimg.com/images/wow/icons/large/inventoryslot_empty.jpg",
                            },
                            level: 0,
                            quality: {
                                type: "UNKNOWN",
                                name: "Unknown",
                            },
                            type: "Unknown",
                            spells: [],
                            qualityName: "unknown",
                        },
                        displayId: null,
                    };
                }

                const forceRefresh = normalizeForceFlag(query.force);
                const useCase = container.resolve(
                    WOW_TOKENS.GetWowItemDetailsUseCase
                );

                return useCase.execute({
                    itemId,
                    forceRefresh,
                });
            }
        )
    );

    return wowItemRouter;
}

function normalizeForceFlag(value?: string | null): boolean {
    if (!value) return false;
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
}
