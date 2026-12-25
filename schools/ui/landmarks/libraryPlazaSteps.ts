import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addGlobeLamp } from "../../../src/architecture/globeLamp";
import { addSlopingPlanter } from "../../../src/architecture/slopingPlanter";
import { addStairFlight, flightDeck } from "../../../src/architecture/stairFlight";
import type { StairFlight } from "../../../src/architecture/stairFlight";
import { addBench, addLitterBin } from "../../../src/architecture/yardFurniture";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

const LEVEL = { plaza: -12.1, walk: -13.66, foot: -14.4 } as const;
const [LANDING, HEAD, TOE, APRON] = [263.8, 265, 271.2, 272.4] as const;
const PLANTERS = { middles: [-200.2, -194.2, -188.2, -182.2], wide: 1.6, z: [264.4, 271.5], tops: [-11.1, -12.55] } as const;
const LAMP_HIGH = 4.6;
const LAMPS = [{ x: -196.9, z: 274.6, foot: -13.87 }, { x: -185.1, z: 274.6, foot: -13.84 }, { x: -197.1, z: 255, foot: -12.15 }, { x: -185.1, z: 255, foot: -11.99 }] as const;

const planterPlots = PLANTERS.middles.map((middle): Plot => ({ x: [middle - PLANTERS.wide / 2, middle + PLANTERS.wide / 2], z: PLANTERS.z }));
const flights = planterPlots.slice(1).map(({ x: [east] }, index): StairFlight => ({
  plot: { x: [planterPlots[index]?.x[1] ?? east, east], z: [HEAD, TOE] }, down: "south", from: LEVEL.plaza, to: LEVEL.walk, foot: LEVEL.foot,
}));
const slabs = flights.flatMap(({ plot: { x } }) => [{ plot: { x, z: [LANDING, HEAD] }, top: LEVEL.plaza }, { plot: { x, z: [TOE, APRON] }, top: LEVEL.walk }] as const);

export const LIBRARY_STEPS: Ring = [[-201, 262.5], [-181.4, 262.5], [-181.4, 272], [-201, 272]];
export const libraryPlazaWalls: readonly Ring[] = planterPlots.map(ringOf);
export const libraryPlazaDecks: readonly Deck[] = flights.map((flight): Deck => {
  const deck = flightDeck(flight);
  const [head, toe] = [deck.points[0], deck.points.at(-1)];
  return { ...deck, points: [...(head ? [{ ...head, z: LANDING }] : []), ...deck.points, ...(toe ? [{ ...toe, z: APRON }] : [])] };
});

export function addPlazaSteps(kit: Kit): void {
  for (const plot of planterPlots) addSlopingPlanter(kit, { ...plot, tops: PLANTERS.tops, foot: LEVEL.foot, wall: "redBrick" });
  for (const flight of flights) addStairFlight(kit, flight, { wall: "concrete", tread: "castStone", rail: "bronze", railAt: "middle" });
  for (const { plot, top } of slabs) {
    const frame = frameOf(plot, "south");
    addBox(kit, frame, "castStone", { x: frame.width / 2, width: frame.width, bottom: LEVEL.foot, top, back: plot.z[0] - plot.z[1], front: 0 });
  }
  for (const { x, z, foot } of LAMPS) addGlobeLamp(kit, { spot: { x, z }, foot, high: LAMP_HIGH });
  addBench(kit, { x: -203.6, z: 269.1, ground: -13.8 });
  addBench(kit, { x: -179.6, z: 270.3, ground: -13.45 });
  addLitterBin(kit, { x: -194.4, z: 272.1, ground: LEVEL.walk });
}
