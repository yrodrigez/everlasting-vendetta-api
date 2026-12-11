import { BlizzardItemService } from "@infrastructure/external/blizzard-item-service";
import type { BattleNetHttpClient } from "@infrastructure/external/battle-net-http-client";
import { describe, expect, it } from "@jest/globals";

describe("BlizzardItemService", () => {
    it("never puts the Blizzard token in the error it throws", async () => {
        const httpClient = {
            fetch: async () => new Response("Not Found", { status: 404 }),
        } as unknown as BattleNetHttpClient;
        const service = new BlizzardItemService("en_US", "eu", httpClient);

        const error = (await service
            .fetchItemDetails("secret-app-token", 19019, "static-classic1x-eu")
            .catch((e: unknown) => e)) as Error;

        expect(error).toBeInstanceOf(Error);
        expect(error.message).not.toContain("secret-app-token");
    });
});
