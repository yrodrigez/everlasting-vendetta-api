import { describe, expect, it, jest } from "@jest/globals";

// ESM-only packages that ts-jest (CJS) cannot load; behaviour is irrelevant here.
jest.mock("p-limit", () => ({
    __esModule: true,
    default: () => async (fn: () => Promise<unknown>) => fn(),
}));
jest.mock("jose", () => ({}));
import { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";
import { buildRosterRoute } from "@http/routes/wow-routes/roster-route";
import type { GetGuildRosterUseCase } from "@use-cases/get-guild-roster-usecase";

describe("GET /wow/roster", () => {
    it("returns the roster resolved from the container use case", async () => {
        const roster = [{ name: "Thrall" }, { name: "Jaina" }];
        const execute = jest.fn(async () => roster);
        const container = new Container();
        container.transient(
            WOW_TOKENS.GetGuildRosterUseCase,
            () => ({ execute }) as unknown as GetGuildRosterUseCase
        );

        const response = await buildRosterRoute(container).request("/");
        const body = (await response.json()) as {
            roster: unknown[];
            count: number;
        };

        expect(response.status).toBe(200);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(body.roster).toEqual(roster);
        expect(body.count).toBe(2);
    });
});
