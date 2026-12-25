import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";

export type DeckSurface = (x: number, z: number) => number | null;

export function deckSurface(deck: Deck): DeckSurface {
  const [across, along] = [deck.points.map(({ x }) => x), deck.points.map(({ z }) => z)];
  const reach = deck.width / 2;
  const [west, east, north, south] = [Math.min(...across) - reach, Math.max(...across) + reach, Math.min(...along) - reach, Math.max(...along) + reach];
  return (x, z) => (x < west || x > east || z < north || z > south ? null : heightOnDeck(deck, x, z));
}
