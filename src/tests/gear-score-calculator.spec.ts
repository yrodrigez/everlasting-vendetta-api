import { describe, expect, it } from "@jest/globals";
import {
    GearScoreCalculator,
    GEAR_SCORE_FORMULA_VERSION,
} from "../infrastructure/services/gear-score-calculator";
import { createEquippedItem } from "../domain/entities/gearscore/equipped-item";
import type { InventoryType } from "../domain/entities/gearscore/inventory-type";
import { ItemQuality } from "../domain/entities/gearscore/item-quality";
import { findGearScoreBracketSize } from "../infrastructure/environment";

// Expected values follow TacoTip's GearScore (GearScoreLite formula), the same
// calculation as the GearScoreTBCClassic addon:
//   floor((itemLevel - A) / B * slotModifier * 1.8618 * qualityScale)
const item = (
    inventoryType: InventoryType,
    itemLevel: number,
    quality: ItemQuality,
    options: { isEnchanted?: boolean; gems?: number } = {}
) =>
    createEquippedItem(
        1,
        inventoryType,
        options.isEnchanted ?? false,
        itemLevel,
        quality,
        Array.from({ length: options.gems ?? 0 }, (_, i) => ({
            id: i + 1,
            itemId: 1000 + i,
            fetchUrl: "",
            displayString: "",
        }))
    );

describe("GearScoreCalculator", () => {
    const calculator = new GearScoreCalculator();

    describe("calculateItemScore", () => {
        it("uses the low item level epic formula below item level 100", () => {
            // (76 - 0.25) / 1.6275 * 1 * 1.8618 = 86.65
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_HEAD", 76, ItemQuality.EPIC)
                )
            ).toBe(86);
        });

        it("uses formula B for epics from item level 100 to 167", () => {
            // (115 - 26) / 1.2 * 1 * 1.8618 = 138.08
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_CHEST", 115, ItemQuality.EPIC)
                )
            ).toBe(138);
        });

        it("uses formula A for rares from item level 148", () => {
            // (150 - 81.375) / 0.8125 * 1 * 1.8618 = 157.25
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_LEGS", 150, ItemQuality.RARE)
                )
            ).toBe(157);
        });

        it("applies the slot modifier", () => {
            // (60 - 8) / 2 * 0.5625 * 1.8618 = 27.23
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_FINGER", 60, ItemQuality.UNCOMMON)
                )
            ).toBe(27);
        });

        it("counts Blizzard's TWOHWEAPON as a two-handed weapon", () => {
            // (76 - 0.25) / 1.6275 * 2 * 1.8618 = 173.31
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_TWOHWEAPON", 76, ItemQuality.EPIC)
                )
            ).toBe(173);
        });

        it("scales legendary items by 1.3 on the epic formula", () => {
            // (80 - 0.25) / 1.6275 * 1 * 1.8618 * 1.3 = 118.60
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_WEAPON", 80, ItemQuality.LEGENDARY)
                )
            ).toBe(118);
        });

        it("scores common items almost nothing", () => {
            expect(
                calculator.calculateItemScore(
                    item("INVTYPE_CHEST", 50, ItemQuality.COMMON)
                )
            ).toBe(0);
        });

        it("does not add points for enchants or gems", () => {
            const plain = calculator.calculateItemScore(
                item("INVTYPE_HEAD", 115, ItemQuality.EPIC)
            );
            const enhanced = calculator.calculateItemScore(
                item("INVTYPE_HEAD", 115, ItemQuality.EPIC, {
                    isEnchanted: true,
                    gems: 3,
                })
            );
            expect(enhanced).toBe(plain);
        });

        it("scores tabards, shirts, ammo and bags as 0", () => {
            for (const type of [
                "INVTYPE_TABARD",
                "INVTYPE_BODY",
                "INVTYPE_AMMO",
                "INVTYPE_BAG",
            ] as InventoryType[]) {
                expect(
                    calculator.calculateItemScore(
                        item(type, 100, ItemQuality.EPIC)
                    )
                ).toBe(0);
            }
        });
    });

    describe("calculateTotalGearScore", () => {
        it("adds item scores and floors the total", () => {
            expect(
                calculator.calculateTotalGearScore([
                    item("INVTYPE_HEAD", 76, ItemQuality.EPIC),
                    item("INVTYPE_CHEST", 115, ItemQuality.EPIC),
                ])
            ).toBe(86 + 138);
        });

        it("weights hunter weapons like TacoTip", () => {
            // ranged: floor(75.75 / 1.6275 * 0.3164 * 1.8618) = 27 -> 27 * 5.3224
            // melee: 173 * 0.3164 (only while a ranged weapon is equipped)
            const total = calculator.calculateTotalGearScore(
                [
                    item("INVTYPE_RANGEDRIGHT", 76, ItemQuality.EPIC),
                    item("INVTYPE_TWOHWEAPON", 76, ItemQuality.EPIC),
                ],
                "HUNTER"
            );
            expect(total).toBe(Math.floor(27 * 5.3224 + 173 * 0.3164));
        });

        it("does not reduce a hunter's melee weapon without a ranged weapon", () => {
            expect(
                calculator.calculateTotalGearScore(
                    [item("INVTYPE_TWOHWEAPON", 76, ItemQuality.EPIC)],
                    "hunter"
                )
            ).toBe(173);
        });

        it("does not weight weapons for other classes", () => {
            expect(
                calculator.calculateTotalGearScore(
                    [
                        item("INVTYPE_RANGEDRIGHT", 76, ItemQuality.EPIC),
                        item("INVTYPE_TWOHWEAPON", 76, ItemQuality.EPIC),
                    ],
                    "WARRIOR"
                )
            ).toBe(27 + 173);
        });

        it("returns at least 1 when the weighted total is above 0", () => {
            // melee: floor((10 - 8) / 2 * 1.8618) = 1 -> 1 * 0.3164; ranged scores 0
            expect(
                calculator.calculateTotalGearScore(
                    [
                        item("INVTYPE_WEAPON", 10, ItemQuality.UNCOMMON),
                        item("INVTYPE_RANGEDRIGHT", 10, ItemQuality.COMMON),
                    ],
                    "HUNTER"
                )
            ).toBe(1);
        });

        it("returns 0 without scored gear", () => {
            expect(calculator.calculateTotalGearScore([])).toBe(0);
            expect(
                calculator.calculateTotalGearScore([
                    item("INVTYPE_CHEST", 60, ItemQuality.COMMON),
                ])
            ).toBe(0);
        });
    });

    describe("getColorForGearScore", () => {
        it.each([
            [0, "common"],
            [200, "common"],
            [201, "common"],
            [401, "uncommon"],
            [601, "rare"],
            [801, "epic"],
            [1001, "legendary"],
            [1201, "relic"],
            [5000, "relic"],
        ] as const)("colours %i with a 200 bracket as %s", (score, color) => {
            expect(calculator.getColorForGearScore(score, 200)).toBe(color);
        });

        it("uses the 400 bracket by default", () => {
            expect(calculator.getColorForGearScore(1900)).toBe("epic");
            expect(calculator.getColorForGearScore(1500)).toBe("rare");
        });
    });

    describe("createEquipmentHash", () => {
        it("changes when the formula version changes, so old cached scores are not reused", async () => {
            expect(GEAR_SCORE_FORMULA_VERSION).toBeGreaterThan(1);
            const items = [{ id: 1, type: "INVTYPE_HEAD", isEnchanted: true }];
            const hash = await calculator.createEquipmentHash(items);
            const data = new TextEncoder().encode(JSON.stringify(items));
            const legacy = Array.from(
                new Uint8Array(await crypto.subtle.digest("SHA-256", data))
            )
                .map((b) => b.toString(16).padStart(2, "0"))
                .join("");
            expect(hash).not.toBe(legacy);
        });
    });
});

describe("findGearScoreBracketSize", () => {
    it.each([
        ["living-flame", 200],
        ["forever", 200],
        ["Spineshatter", 400],
        ["unknown-realm", 400],
    ])("%s uses a %i bracket", (realm, size) => {
        expect(findGearScoreBracketSize(realm)).toBe(size);
    });
});
