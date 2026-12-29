import type { EquippedItem } from "@entities/gearscore/equipped-item";
import { INVENTORY_TYPE_INFO } from "@entities/gearscore/inventory-type";
import { ItemQuality } from "@entities/gearscore/item-quality";
import type { GearScoreColor } from "@entities/gearscore/gear-score";

// GearScore as calculated by TacoTip (GearScoreLite formula) and by the
// GearScoreTBCClassic addon, so the website shows the same number as in game.

/**
 * Bumped whenever the formula changes. It is part of the equipment hash, so
 * scores cached with an older formula are not reused.
 *   1: single linear table, enchant x1.05 and +5 per gem
 *   2: TacoTip formula, no enchant or gem bonus
 */
export const GEAR_SCORE_FORMULA_VERSION = 2;

type FormulaCoefficients = { A: number; B: number };
type FormulaTable = Partial<Record<ItemQuality, FormulaCoefficients>>;

// GearScoreLite formula tables, selected by rarity and item level.
const GS_FORMULA: Record<"A" | "B" | "C", FormulaTable> = {
    A: {
        [ItemQuality.EPIC]: { A: 91.45, B: 0.65 },
        [ItemQuality.RARE]: { A: 81.375, B: 0.8125 },
        [ItemQuality.UNCOMMON]: { A: 73.0, B: 1.0 },
    },
    B: {
        [ItemQuality.EPIC]: { A: 26.0, B: 1.2 },
        [ItemQuality.RARE]: { A: 0.75, B: 1.8 },
        [ItemQuality.UNCOMMON]: { A: 8.0, B: 2.0 },
        [ItemQuality.COMMON]: { A: 0.0, B: 2.25 },
    },
    C: {
        [ItemQuality.EPIC]: { A: 0.25, B: 1.6275 },
    },
};

const DEFAULT_BRACKET_SIZE = 400;
const GS_SCALE = 1.8618;
const HUNTER_MELEE_WEIGHT = 0.3164;
const HUNTER_RANGED_WEIGHT = 5.3224;

// Item types worn in the main and off hand (slots 16 and 17).
const MELEE_SLOT_TYPES: readonly string[] = [
    "INVTYPE_2HWEAPON",
    "INVTYPE_TWOHWEAPON",
    "INVTYPE_WEAPONMAINHAND",
    "INVTYPE_WEAPONOFFHAND",
    "INVTYPE_WEAPON",
    "INVTYPE_SHIELD",
    "INVTYPE_HOLDABLE",
];
// Item types worn in the ranged slot (slot 18).
const RANGED_SLOT_TYPES: readonly string[] = [
    "INVTYPE_RANGED",
    "INVTYPE_RANGEDRIGHT",
    "INVTYPE_THROWN",
    "INVTYPE_RELIC",
];

// TacoTip colour per bracket (Trash, Common, Uncommon, Superior, Epic,
// Legendary, Artifact) mapped to the colour names the website knows.
const BRACKET_COLORS: readonly GearScoreColor[] = [
    "common",
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary",
    "relic",
];

export class GearScoreCalculator {
    /**
     * Gear score of a single item. Enchants and gems do not change it.
     */
    calculateItemScore(item: EquippedItem): number {
        const typeInfo = INVENTORY_TYPE_INFO[item.inventoryType];
        if (!typeInfo || typeInfo.slotModifier === 0) {
            return 0;
        }

        let rarity: number = item.quality;
        let itemLevel = item.itemLevel;
        let qualityScale = 1;
        if (rarity === ItemQuality.LEGENDARY) {
            qualityScale = 1.3;
            rarity = ItemQuality.EPIC;
        } else if (
            rarity === ItemQuality.COMMON ||
            rarity === ItemQuality.POOR
        ) {
            qualityScale = 0.005;
            rarity = ItemQuality.UNCOMMON;
        } else if (rarity === ItemQuality.HEIRLOOM) {
            rarity = ItemQuality.RARE;
            itemLevel = 187.05;
        }

        const coefficients = this.selectFormula(rarity, itemLevel)[
            rarity as ItemQuality
        ];
        if (!coefficients) {
            return 0;
        }

        const gearScore = Math.floor(
            ((itemLevel - coefficients.A) / coefficients.B) *
                typeInfo.slotModifier *
                GS_SCALE *
                qualityScale
        );

        return Math.max(gearScore, 0);
    }

    /**
     * Total gear score of the equipped items. For hunters, melee weapons count
     * x0.3164 while a ranged weapon is equipped and the ranged weapon x5.3224.
     */
    calculateTotalGearScore(
        items: EquippedItem[],
        classToken?: string
    ): number {
        const isHunter = classToken?.toUpperCase() === "HUNTER";
        const hasRangedItem = items.some((item) =>
            RANGED_SLOT_TYPES.includes(item.inventoryType)
        );

        const totalScore = items.reduce((sum, item) => {
            let score = this.calculateItemScore(item);
            if (isHunter) {
                if (MELEE_SLOT_TYPES.includes(item.inventoryType)) {
                    score *= hasRangedItem ? HUNTER_MELEE_WEIGHT : 1;
                } else if (RANGED_SLOT_TYPES.includes(item.inventoryType)) {
                    score *= HUNTER_RANGED_WEIGHT;
                }
            }
            return sum + score;
        }, 0);

        if (totalScore <= 0) {
            return 0;
        }
        return Math.max(Math.floor(totalScore), 1);
    }

    /**
     * Colour of a gear score: seven brackets of bracketSize points each
     * (200 on Classic Era and Forever, 400 on TBC).
     */
    getColorForGearScore(
        gearScore: number,
        bracketSize: number = DEFAULT_BRACKET_SIZE
    ): GearScoreColor {
        if (gearScore <= 0) {
            return BRACKET_COLORS[0];
        }
        const bracket = Math.ceil(gearScore / bracketSize) - 1;
        return BRACKET_COLORS[Math.min(bracket, BRACKET_COLORS.length - 1)];
    }

    /**
     * Creates a hash from equipped items for caching purposes
     */
    async createEquipmentHash(
        items: Array<{
            id: number;
            type: string;
            isEnchanted: boolean;
        }>
    ): Promise<string> {
        const sortedItems = [...items].sort((a, b) => a.id - b.id);
        const str = JSON.stringify({
            formulaVersion: GEAR_SCORE_FORMULA_VERSION,
            items: sortedItems,
        });
        const data = new TextEncoder().encode(str);
        const hashBuffer = await crypto.subtle.digest("SHA-256", data);

        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    }

    private selectFormula(rarity: number, itemLevel: number): FormulaTable {
        if (itemLevel < 100 && rarity === ItemQuality.EPIC) {
            return GS_FORMULA.C;
        }
        if (itemLevel < 168 && rarity === ItemQuality.EPIC) {
            return GS_FORMULA.B;
        }
        if (itemLevel < 148 && rarity === ItemQuality.RARE) {
            return GS_FORMULA.B;
        }
        if (itemLevel < 138 && rarity === ItemQuality.UNCOMMON) {
            return GS_FORMULA.B;
        }
        if (itemLevel <= 120) {
            return GS_FORMULA.B;
        }
        return GS_FORMULA.A;
    }
}
