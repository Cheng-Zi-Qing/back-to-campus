import { addBar } from "./bar";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import type { PlanPoint } from "./parts";
import { addSlantPanel } from "./slantPanel";
import { addThickRoof } from "./thickRoof";

export type RoofLook = Readonly<{ material: FacadeMaterial; trim: FacadeMaterial; soffit: FacadeMaterial; thick: number }>;
export type GableRoof = RoofLook & Readonly<{ ridge: "x" | "z"; at: number; span: readonly [from: number, to: number]; reach: readonly [before: number, after: number]; peak: number; pitch: number }>;
export type HipRoof = RoofLook & Readonly<{ plot: Plot; eaves: number; pitch: number }>;

export const heightUnderGable = ({ at, peak, pitch, thick }: Pick<GableRoof, "at" | "peak" | "pitch" | "thick">, aside: number): number => peak - pitch * Math.abs(aside - at) - thick;

export function addGableRoof(kit: Kit, { ridge, at, span: [from, to], reach: [before, after], peak, pitch, thick, material, trim, soffit }: GableRoof): void {
  const spot = (along: number, aside: number): PlanPoint => (ridge === "x" ? { x: along, z: aside } : { x: aside, z: along });
  const topAt = ({ x, z }: PlanPoint): number => peak - pitch * Math.abs((ridge === "x" ? z : x) - at);
  for (const edge of [at - before, at + after]) {
    if (edge === at) continue;
    addThickRoof(kit, { outline: [spot(from, at), spot(to, at), spot(to, edge), spot(from, edge)], topAt, thick, material, edge: trim, underside: soffit });
  }
}

export function addRakeBoards(kit: Kit, roof: GableRoof, { along, deep, out, material }: Readonly<{ along: number; deep: number; out: number; material: FacadeMaterial }>): void {
  const { ridge, at, reach: [before, after] } = roof;
  const endAt = (aside: number) => ({ ...(ridge === "x" ? { x: along, z: aside } : { x: aside, z: along }), bottom: heightUnderGable(roof, aside) - deep, top: heightUnderGable(roof, aside) });
  for (const edge of [at - before, at + after]) addSlantPanel(kit, { from: endAt(edge), to: endAt(at), thick: out, material });
}

const SEAM = { radius: 0.022, sides: 4 } as const;

export function addStandingSeams(kit: Kit, { ridge, at, span: [from, to], reach: [before, after], peak, pitch }: GableRoof, { every, material }: Readonly<{ every: number; material: FacadeMaterial }>): void {
  const count = Math.max(1, Math.round((to - from) / every));
  const spot = (along: number, aside: number): readonly [number, number, number] => {
    const height = peak - pitch * Math.abs(aside - at) + SEAM.radius / 2;
    return ridge === "x" ? [along, height, aside] : [aside, height, along];
  };
  for (let seam = 0; seam < count; seam++) {
    const along = from + ((seam + 0.5) * (to - from)) / count;
    for (const edge of [at - before, at + after]) if (edge !== at) addBar(kit, { from: spot(along, at), to: spot(along, edge), ...SEAM, material });
  }
}

export function addHipRoof(kit: Kit, { plot: { x: [west, east], z: [north, south] }, eaves, pitch, thick, material, trim, soffit }: HipRoof): void {
  const half = Math.min(east - west, south - north) / 2;
  const isAlongX = east - west > south - north;
  const [start, end]: readonly [PlanPoint, PlanPoint] = isAlongX
    ? [{ x: west + half, z: north + half }, { x: east - half, z: north + half }]
    : [{ x: west + half, z: north + half }, { x: west + half, z: south - half }];
  const [nw, ne, se, sw] = [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }] as const;
  const [northEast, southWest] = isAlongX ? [end, start] : [start, end];
  const slopes: readonly Readonly<{ outline: readonly PlanPoint[]; inward: (spot: PlanPoint) => number }>[] = [
    { outline: [nw, ne, northEast, start], inward: ({ z }) => z - north },
    { outline: [ne, se, end, northEast], inward: ({ x }) => east - x },
    { outline: [se, sw, southWest, end], inward: ({ z }) => south - z },
    { outline: [sw, nw, start, southWest], inward: ({ x }) => x - west },
  ];
  for (const { outline, inward } of slopes) {
    const corners = outline.filter((spot, index) => !outline.slice(0, index).some(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < 1e-6));
    addThickRoof(kit, { outline: corners, topAt: (spot) => eaves + pitch * inward(spot), thick, material, edge: trim, underside: soffit });
  }
}
