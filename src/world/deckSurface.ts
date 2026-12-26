import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";
import type { Area } from "./mapPackage";

export type DeckSurface = (x: number, z: number) => number | null;

export function reachOfDeck({ points, width }: Deck): Area {
  const [across, along] = [points.map(({ x }) => x), points.map(({ z }) => z)];
  const reach = width / 2;
  return { west: Math.min(...across) - reach, east: Math.max(...across) + reach, north: Math.min(...along) - reach, south: Math.max(...along) + reach };
}

export function deckSurface(deck: Deck): DeckSurface {
  const { west, east, north, south } = reachOfDeck(deck);
  return (x, z) => (x < west || x > east || z < north || z > south ? null : heightOnDeck(deck, x, z));
}
