import type { FacadeMaterial, Kit, Plot } from "./facade";
import { boxBetween } from "./parts";
import { addPipeRail } from "./pipeRail";
import { addRampSlab } from "./rampSlab";

type Span = readonly [number, number];
export type Stairwell = Readonly<{
  plot: Plot; floors: readonly number[]; landings: readonly number[]; landingSide: "low" | "high"; along: "x" | "z"; slab: FacadeMaterial; rail: FacadeMaterial; landingDeep?: number;
}>;
type Flight = Readonly<{ span: Span; lane: Span; atFirst: number; atLast: number; railAt: number }>;
const LANDING_DEEP = 2;
const FLIGHT = { thick: 0.24, gap: 0.12 } as const;
const SLAB_THICK = 0.3;
const RISER = 0.17;
const RAIL = { heights: [0.35, 0.6, 0.95], inset: 0.05 } as const;

export function addStairwell(kit: Kit, well: Stairwell): void {
  const { plot, floors, landings, landingSide, along, slab, landingDeep = LANDING_DEEP } = well;
  const turnedPlot = (span: Span, across: Span): Plot => (along === "x" ? { x: span, z: across } : { x: across, z: span });
  const [run, across] = along === "x" ? [plot.x, plot.z] : [plot.z, plot.x];
  const middle = (across[0] + across[1]) / 2;
  const [first, last] = [run[0] + landingDeep, run[1] - landingDeep];
  const [landing, floor] = landingSide === "low" ? [[run[0], first], [last, run[1]]] as const : [[last, run[1]], [run[0], first]] as const;
  const addSlab = (at: Plot, level: number): void => addRampSlab(kit, { plot: at, from: level, to: level, thick: SLAB_THICK, material: slab });
  for (const level of landings) addSlab(turnedPlot(landing, across), level);
  for (const level of floors) addSlab(turnedPlot(floor, across), level);
  const climb = (from: number, to: number, lane: Span, railAt: number): void => {
    const [atFirst, atLast] = landingSide === "low" ? [from, to] : [to, from];
    addFlight(kit, well, { span: [first, last], lane, atFirst, atLast, railAt });
  };
  const [near, far] = [middle - FLIGHT.gap, middle + FLIGHT.gap];
  for (const level of landings) {
    const [above, below] = [floors.find((height) => height > level), floors.findLast((height) => height < level)];
    if (above !== undefined) climb(level, above, [across[0], near], near - RAIL.inset);
    if (below !== undefined) climb(level, below, [far, across[1]], far + RAIL.inset);
  }
}

function addFlight(kit: Kit, { along, slab, rail }: Stairwell, { span: [first, last], lane, atFirst, atLast, railAt }: Flight): void {
  const steps = Math.max(1, Math.round(Math.abs(atLast - atFirst) / RISER));
  const [going, rise] = [(last - first) / steps, Math.abs(atLast - atFirst) / steps];
  const [low, isUp] = [Math.min(atFirst, atLast), atLast > atFirst];
  for (let step = 0; step < steps; step++) {
    const top = low + (step + 0.5) * rise;
    const start = isUp ? first + step * going : last - (step + 1) * going;
    const [bottom, end] = [top - FLIGHT.thick, start + going];
    kit.add(slab, along === "x" ? boxBetween([start, bottom, lane[0]], [end, top, lane[1]]) : boxBetween([lane[0], bottom, start], [lane[1], top, end]));
  }
  const path = along === "x" ? [{ x: first, y: atFirst, z: railAt }, { x: last, y: atLast, z: railAt }] : [{ x: railAt, y: atFirst, z: first }, { x: railAt, y: atLast, z: last }];
  addPipeRail(kit, { path, heights: RAIL.heights, material: rail });
}
