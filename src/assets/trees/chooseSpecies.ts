import { requirePresent } from "../../invariant";
import type { Random } from "../../random";
import type { TreeSpecies } from "./recipes";

export type ObservedSpecies = TreeSpecies | "broadleaf" | "evergreen";
const BROADLEAF = ["maple", "oak", "oak", "elm", "honeylocust", "maple"] as const;
const EVERGREEN = ["pine", "spruce"] as const;

export function chooseSpecies(observed: ObservedSpecies, random: Random): TreeSpecies {
  if (observed === "broadleaf") return pick(BROADLEAF, random);
  if (observed === "evergreen") return pick(EVERGREEN, random);
  return observed;
}

export const pick = <Item>(items: readonly Item[], random: Random): Item =>
  requirePresent(items[Math.floor(random() * items.length)], "item to pick");
