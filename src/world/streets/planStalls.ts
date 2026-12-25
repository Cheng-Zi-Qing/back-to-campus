import { requirePresent } from "../../invariant";
import type { MapSummary } from "../mapPackage";
import type { Ring } from "../rings";
import type { Stripe } from "./planMarkings";

type Row = MapSummary["stalls"][number];
type Spot = Ring[number];
type Place = (along: number, across: number) => Spot;

const LINE = 0.1;
const WIDEST_STRIP = 0.5;
const HATCH = { apart: 0.5, slant: 0.6 } as const;
const SYMBOL = { size: 1.3, line: 0.1, turns: 10 } as const;
const WHEEL = { along: 0.42, across: 0.5, radius: 0.36, from: -0.35 * Math.PI, to: 1.05 * Math.PI } as const;
const SITTER: readonly Ring[] = [
  [[-0.95, 0.72], [-0.2, 0.62], [-0.1, 0.2], [0.35, 0.02]],
  [[-0.62, 0.66], [-0.6, 0.3]],
];

export function planStalls(rows: MapSummary["stalls"]): Stripe[] {
  return rows.flatMap((row) => [...fillsOf(row), ...dividersOf(row), ...detailsOf(row)]);
}

function placeIn({ start: [x, z], step: [stepX, stepZ], depth: [depthX, depthZ] }: Row, stall: number): Place {
  return (along, across) => [x + stepX * (stall + along) + depthX * across, z + stepZ * (stall + along) + depthZ * across];
}

function fillsOf(row: Row): Stripe[] {
  if (row.look !== "accessible") return [];
  const place = placeIn(row, 0);
  const deep = Math.hypot(...row.depth);
  const strips = Math.ceil(deep / WIDEST_STRIP);
  return Array.from({ length: strips }, (_, index): Stripe => ({ points: [place(0, (index + 0.5) / strips), place(row.stalls, (index + 0.5) / strips)], width: deep / strips, color: "blue" }));
}

function dividersOf(row: Row): Stripe[] {
  const place = placeIn(row, 0);
  return Array.from({ length: row.stalls + 1 }, (_, index) => white([place(index, 0), place(index, 1)]));
}

function detailsOf(row: Row): Stripe[] {
  if (row.look === undefined) return [];
  const [long, deep] = [Math.hypot(...row.step), Math.hypot(...row.depth)];
  const edge = white([placeIn(row, 0)(0, 1), placeIn(row, 0)(row.stalls, 1)]);
  const inside = row.look === "accessible" ? wheelchairLines : hatchBars;
  return [edge, ...Array.from({ length: row.stalls }, (_, stall) => inside(placeIn(row, stall), { long, deep })).flat()];
}

type Size = Readonly<{ long: number; deep: number }>;

function hatchBars(place: Place, { long }: Size): Stripe[] {
  const count = Math.max(1, Math.round((long - HATCH.slant) / HATCH.apart));
  const step = (long - HATCH.slant) / count;
  return Array.from({ length: count + 1 }, (_, index) => white([place((index * step) / long, 0), place((index * step + HATCH.slant) / long, 1)]));
}

function wheelchairLines(place: Place, { long, deep }: Size): Stripe[] {
  const size = Math.min(SYMBOL.size, deep / 2, long / 4);
  const at = ([along, across]: Spot): Spot => place(0.5 + (along * size) / long, 0.5 + ((across - 0.35) * size) / deep);
  const wheel = Array.from({ length: SYMBOL.turns + 1 }, (_, index): Spot => {
    const angle = WHEEL.from + ((WHEEL.to - WHEEL.from) * index) / SYMBOL.turns;
    return [WHEEL.along + WHEEL.radius * Math.sin(angle), WHEEL.across - WHEEL.radius * Math.cos(angle)];
  });
  return [wheel, ...SITTER].flatMap((path) => path.slice(1).map((to, index): Stripe => ({ points: [at(requirePresent(path[index], "symbol point")), at(to)], width: SYMBOL.line, color: "white" })));
}

const white = (points: Ring): Stripe => ({ points, width: LINE, color: "white" });
