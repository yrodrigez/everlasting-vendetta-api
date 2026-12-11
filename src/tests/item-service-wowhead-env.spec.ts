import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ItemService } from "../infrastructure/external/item-service";

const CLASSIC_PLUS_ONLY_ITEM = 270275;

function wowheadOnlyKnowsItemIn(dataEnv: number) {
    return jest.fn(async (input: unknown) => {
        const url = String(input);
        if (url.startsWith("https://www.wowhead.com/item=")) {
            return { ok: true, status: 200, text: async () => "&quot;displayId&quot;: 777" };
        }
        if (url.includes(`dataEnv=${dataEnv}&`)) {
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    name: "Cleansed Vilebranch Medallion",
                    quality: 2,
                    icon: "inv_misc_coin_09",
                    tooltip: "<table><tr><td>Item Level 50</td></tr></table>",
                    spells: [],
                }),
            };
        }
        return { ok: false, status: 404, statusText: "Not Found" };
    });
}

function createService() {
    const database = {
        from: jest.fn(() => ({ upsert: jest.fn(async () => ({ error: null })) })),
    };
    return new ItemService(database as any);
}

describe("ItemService wowhead data environments", () => {
    beforeEach(() => {
        delete (globalThis as any).fetch;
    });

    afterEach(() => {
        delete (globalThis as any).fetch;
    });

    it("finds Forever items that only exist in wowhead's classic-plus environment", async () => {
        const fetchMock = wowheadOnlyKnowsItemIn(16);
        (globalThis as any).fetch = fetchMock;

        const item = await createService().getItem(CLASSIC_PLUS_ONLY_ITEM, true);

        expect(item).toMatchObject({
            id: CLASSIC_PLUS_ONLY_ITEM,
            name: "Cleansed Vilebranch Medallion",
            itemLevel: 50,
            displayId: 777,
        });
    });

    it("prefers the classic environment when the item exists there", async () => {
        const fetchMock = wowheadOnlyKnowsItemIn(4);
        (globalThis as any).fetch = fetchMock;

        await createService().getItem(19019, true);

        const tooltipCalls = fetchMock.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes("nether.wowhead.com"));
        expect(tooltipCalls).toEqual([
            "https://nether.wowhead.com/tooltip/item/19019?dataEnv=4&locale=0",
        ]);
    });

    it("fails when no wowhead environment knows the item", async () => {
        (globalThis as any).fetch = wowheadOnlyKnowsItemIn(-1);

        await expect(createService().getItem(1, true)).rejects.toThrow(
            /Failed to fetch WoWHead item 1/
        );
    });
});
