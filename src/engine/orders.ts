import { nextInt } from "./rng";
import type { CraftOrder, MatchedLine, OrderKind } from "./types";

interface OrderTemplate {
  kind: OrderKind;
  title: string;
  rewardPoints: number;
  rewardTicket: "wild" | "clone";
}

export const ORDER_TEMPLATES: readonly OrderTemplate[] = [
  { kind: "diagonal", title: "Score a Diagonal", rewardPoints: 400, rewardTicket: "wild" },
  { kind: "flush", title: "Craft a Flush", rewardPoints: 500, rewardTicket: "clone" },
  { kind: "straight", title: "Craft a Straight", rewardPoints: 450, rewardTicket: "wild" },
  { kind: "cross_match", title: "Clear 2+ Lines at Once", rewardPoints: 600, rewardTicket: "clone" },
  { kind: "star_strike", title: "Match Through ★ ×2 Tile", rewardPoints: 350, rewardTicket: "wild" },
  { kind: "cascade", title: "Trigger a ×2 Cascade", rewardPoints: 500, rewardTicket: "clone" },
  { kind: "trips_plus", title: "Score 3-of-a-Kind+", rewardPoints: 300, rewardTicket: "wild" },
];

export function pickNextOrder(
  rngState: number,
  idSeq: number,
  excludeKind?: OrderKind,
): { order: CraftOrder; rngState: number; idSeq: number } {
  const candidates = excludeKind
    ? ORDER_TEMPLATES.filter((t) => t.kind !== excludeKind)
    : ORDER_TEMPLATES;
  const [idx, nextState] = nextInt(rngState, candidates.length);
  const template = candidates[idx];
  const nextSeq = idSeq + 1;
  return {
    order: {
      id: `o-${nextSeq}`,
      kind: template.kind,
      title: template.title,
      rewardPoints: template.rewardPoints,
      rewardTicket: template.rewardTicket,
    },
    rngState: nextState,
    idSeq: nextSeq,
  };
}

export function doesWaveSatisfyOrder(
  order: CraftOrder,
  wave: number,
  lines: readonly MatchedLine[],
): boolean {
  if (lines.length === 0) return false;
  switch (order.kind) {
    case "diagonal":
      return lines.some((l) => l.lineType === "diag");
    case "flush":
      return lines.some(
        (l) =>
          l.handRank === "FLUSH" ||
          l.handRank === "STRAIGHT_FLUSH" ||
          l.handRank === "ROYAL_FLUSH" ||
          l.handRank === "FLUSH_FIVE",
      );
    case "straight":
      return lines.some(
        (l) =>
          l.handRank === "STRAIGHT" ||
          l.handRank === "STRAIGHT_FLUSH" ||
          l.handRank === "ROYAL_FLUSH",
      );
    case "cross_match":
      return lines.length >= 2;
    case "star_strike":
      return lines.some((l) => Boolean(l.hasBonusTile));
    case "cascade":
      return wave >= 2;
    case "trips_plus":
      return lines.some((l) => l.handRank !== "TWO_PAIR");
  }
}
