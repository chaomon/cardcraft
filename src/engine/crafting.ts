import type { CraftRecipe, ModifierCard, ModifierKind } from "./types";

const RECIPE_MAP = new Map<string, CraftRecipe>();

function register(a: ModifierKind, b: ModifierKind, recipe: CraftRecipe): void {
  const key = a <= b ? `${a}|${b}` : `${b}|${a}`;
  RECIPE_MAP.set(key, recipe);
}

// Additive rank upgrades
register("add_1", "add_1", { resultKind: "add_2", resultLabel: "+2", description: "+1 + +1 → +2" });
register("add_1", "add_2", { resultKind: "add_3", resultLabel: "+3", description: "+1 + +2 → +3" });
register("sub_1", "sub_1", { resultKind: "sub_2", resultLabel: "-2", description: "-1 + -1 → -2" });
register("sub_1", "sub_2", { resultKind: "sub_3", resultLabel: "-3", description: "-1 + -2 → -3" });

// Opposites cancel into tactical Swap
register("add_1", "sub_1", { resultKind: "swap", resultLabel: "⇄ Swap", description: "+1 + -1 → ⇄ Swap" });
register("add_2", "sub_2", { resultKind: "swap", resultLabel: "⇄ Swap", description: "+2 + -2 → ⇄ Swap" });
register("add_3", "sub_3", { resultKind: "swap", resultLabel: "⇄ Swap", description: "+3 + -3 → ⇄ Swap" });
register("suit_cw", "suit_ccw", { resultKind: "swap", resultLabel: "⇄ Swap", description: "Next + Prev → ⇄ Swap" });

// Rare Golden fusions
register("swap", "swap", { resultKind: "clone", resultLabel: "⧉ Clone", description: "Swap + Swap → ⧉ Clone" });
register("add_3", "add_3", { resultKind: "wild", resultLabel: "★ Wild", description: "+3 + +3 → ★ Wild" });
register("sub_3", "sub_3", { resultKind: "wild", resultLabel: "★ Wild", description: "-3 + -3 → ★ Wild" });
register("suit_cw", "suit_cw", { resultKind: "wild", resultLabel: "★ Wild", description: "Next + Next → ★ Wild" });
register("suit_ccw", "suit_ccw", { resultKind: "wild", resultLabel: "★ Wild", description: "Prev + Prev → ★ Wild" });

/**
 * Order-independent lookup for fusing two modifier tickets in hand.
 */
export function getCraftRecipe(a: ModifierCard, b: ModifierCard): CraftRecipe | null {
  const key = a.kind <= b.kind ? `${a.kind}|${b.kind}` : `${b.kind}|${a.kind}`;
  return RECIPE_MAP.get(key) ?? null;
}

/**
 * Returns every valid fusion partner for a selected modifier index in hand.
 */
export function findCraftPartners(
  hand: readonly ModifierCard[],
  selectedIndex: number,
): Array<{ partnerIndex: number; recipe: CraftRecipe }> {
  const selected = hand[selectedIndex];
  if (!selected) return [];
  const results: Array<{ partnerIndex: number; recipe: CraftRecipe }> = [];
  for (let i = 0; i < hand.length; i++) {
    if (i === selectedIndex) continue;
    const recipe = getCraftRecipe(selected, hand[i]);
    if (recipe) {
      results.push({ partnerIndex: i, recipe });
    }
  }
  return results;
}
