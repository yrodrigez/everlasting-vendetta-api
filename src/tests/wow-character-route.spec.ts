import { describe, expect, it, jest } from "@jest/globals";

// ESM-only packages that ts-jest (CJS) cannot load; behaviour is irrelevant here.
jest.mock("p-limit", () => ({
    __esModule: true,
    default: () => async (fn: () => Promise<unknown>) => fn(),
}));
jest.mock("jose", () => ({}));
import { Container } from "@infrastructure/di/container";
import { EXTERNAL_TOKENS } from "@infrastructure/di/external/external.container";
import { buildWowCharacterRoute } from "@http/routes/wow-routes/wow-character-route";
import type { IWowCharacterService } from "@repositories/i-wow-character-service";
import type ITokenRepository from "@repositories/i-token-repository";

const routeWith = (service: Partial<IWowCharacterService>) => {
    const container = new Container();
    container.transient(
        EXTERNAL_TOKENS.WowCharacterService,
        () => service as IWowCharacterService
    );
    container.transient(
        EXTERNAL_TOKENS.BlizzardTokenRepository,
        () =>
            ({
                getCurrentToken: async () => ({ access_token: "app-token" }),
            }) as unknown as ITokenRepository
    );
    return buildWowCharacterRoute(container);
};

describe("GET /wow/character/:realm/:name/profile/:resource", () => {
    it("returns the Blizzard resource for the character slug", async () => {
        const getCharacterProfileResource = jest.fn(async (..._args: unknown[]) => ({
            health: 4200,
        }));
        const route = routeWith({ getCharacterProfileResource });

        const response = await route.request(
            "/forever/aldo-ferro/profile/statistics"
        );
        const body = (await response.json()) as { health: number };

        expect(response.status).toBe(200);
        expect(body.health).toBe(4200);
        expect(getCharacterProfileResource).toHaveBeenCalledWith(
            "forever",
            "aldo ferro",
            "statistics",
            "app-token"
        );
    });

    it("rejects resources it does not expose", async () => {
        const getCharacterProfileResource = jest.fn(async (..._args: unknown[]) => ({}));
        const route = routeWith({ getCharacterProfileResource });

        const response = await route.request(
            "/forever/aldo-ferro/profile/achievements"
        );

        expect(response.status).toBe(400);
        expect(getCharacterProfileResource).not.toHaveBeenCalled();
    });
});
