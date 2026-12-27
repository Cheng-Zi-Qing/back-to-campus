import type { FacadeMaterial, Kit } from "./facade";
import { InvariantError, requirePresent } from "../invariant";
import { facadeFrame, quadsGeometry, sweepGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type Arc = Readonly<{ center: PlanPoint; radius: number; from: number; to: number }>;
export type ArcSlab = Readonly<{ center: PlanPoint; from: number; to: number; inner: number; outer: number; bottom: number; top: number }>;
const DEGREES_A_STEP = 4;

export function onArc({ center, radius }: Pick<Arc, "center" | "radius">, degrees: number): PlanPoint {
  const turn = (degrees * Math.PI) / 180;
  return { x: center.x + radius * Math.cos(turn), z: center.z + radius * Math.sin(turn) };
}

export function arcPath(arc: Arc, steps = Math.max(1, Math.ceil((arc.to - arc.from) / DEGREES_A_STEP))): readonly PlanPoint[] {
  return Array.from({ length: steps + 1 }, (_, step) => onArc(arc, arc.from + ((arc.to - arc.from) * step) / steps));
}

export function chordFrames(arc: Arc, chords: number): readonly FacadeFrame[] {
  const path = arcPath(arc, chords);
  return path.slice(1).map((end, index) => facadeFrame(requirePresent(path[index], "chord start"), end));
}

export function addArcSlab(kit: Kit, material: FacadeMaterial, { center, from, to, inner, outer, bottom, top }: ArcSlab): void {
  const path = arcPath({ center, radius: outer, from, to });
  const back = inner - outer;
  kit.add(material, sweepGeometry({ path, closed: false, profile: [{ out: 0, y: bottom }, { out: 0, y: top }, { out: back, y: top }, { out: back, y: bottom }, { out: 0, y: bottom }] }));
  const cap = (degrees: number, [near, far]: readonly [number, number]) => {
    const [a, b] = [onArc({ center, radius: near }, degrees), onArc({ center, radius: far }, degrees)];
    return [[a.x, bottom, a.z], [b.x, bottom, b.z], [b.x, top, b.z], [a.x, top, a.z]] as const;
  };
  kit.add(material, quadsGeometry([cap(from, [outer, inner]), cap(to, [inner, outer])]));
}

export type RakedArcWall = Readonly<{ center: PlanPoint; from: number; to: number; inner: number; outer: number; foot: number; topAt: (degrees: number) => number }>;

export function addRakedArcWall(kit: Kit, material: FacadeMaterial, { center, from, to, inner, outer, foot, topAt }: RakedArcWall): void {
  const steps = Math.max(1, Math.ceil((to - from) / DEGREES_A_STEP));
  const cuts = Array.from({ length: steps + 1 }, (_, step) => {
    const degrees = from + ((to - from) * step) / steps;
    const [near, far] = [onArc({ center, radius: inner }, degrees), onArc({ center, radius: outer }, degrees)];
    return { near, far, top: topAt(degrees) };
  });
  const quads = cuts.slice(1).flatMap((end, index) => {
    const start = requirePresent(cuts[index], "wall cut");
    const at = ({ x, z }: PlanPoint, y: number) => [x, y, z] as const;
    return [
      [at(end.far, foot), at(start.far, foot), at(start.far, start.top), at(end.far, end.top)],
      [at(start.near, foot), at(end.near, foot), at(end.near, end.top), at(start.near, start.top)],
      [at(end.far, end.top), at(start.far, start.top), at(start.near, start.top), at(end.near, end.top)],
    ] as const;
  });
  const [first, last] = [requirePresent(cuts[0], "first cut"), requirePresent(cuts.at(-1), "last cut")];
  const cap = (left: PlanPoint, right: PlanPoint, top: number) => [[left.x, foot, left.z], [right.x, foot, right.z], [right.x, top, right.z], [left.x, top, left.z]] as const;
  kit.add(material, quadsGeometry([...quads, cap(first.far, first.near, first.top), cap(last.near, last.far, last.top)]));
}

export type ArcStairs = Readonly<{ radius: number; from: number; to: number; high: number; low: number; flights: readonly number[]; tread: number }>;
export type ArcStep = Readonly<{ from: number; to: number; top: number }>;
type ArcSpot = Readonly<{ degrees: number; y: number }>;
export type ArcFlight = Readonly<{ high: ArcSpot; low: ArcSpot }>;

export function arcStairs({ radius, from, to, high, low, flights, tread }: ArcStairs): Readonly<{ steps: readonly ArcStep[]; flights: readonly ArcFlight[] }> {
  const risers = flights.reduce((sum, count) => sum + count, 0);
  const [way, rise, pace] = [Math.sign(to - from), (high - low) / risers, ((tread / radius) * 180) / Math.PI];
  const spare = Math.abs(to - from) - pace * risers;
  if (spare < 0) throw new InvariantError(`${risers} steps of ${tread} m do not fit on ${Math.abs(to - from)} degrees`);
  const landing = flights.length > 1 ? spare / (flights.length - 1) : 0;
  const isLanding = flights.flatMap((count, flight) => Array.from({ length: count }, (_, step) => step === count - 1 && flight < flights.length - 1));
  const starts = isLanding.reduce<readonly number[]>((edges, ends) => [...edges, (edges.at(-1) ?? from) + way * (pace + (ends ? landing : 0))], [from]);
  const steps = isLanding.map((_, index): ArcStep => ({ from: requirePresent(starts[index], "step start"), to: requirePresent(starts[index + 1], "step end"), top: high - rise * (index + 1) }));
  const firsts = flights.map((_, flight) => flights.slice(0, flight).reduce((sum, count) => sum + count, 0));
  return {
    steps,
    flights: firsts.map((first, flight) => {
      const count = requirePresent(flights[flight], "flight");
      const start = requirePresent(starts[first], "flight start");
      return { high: { degrees: start, y: high - rise * first }, low: { degrees: start + way * pace * count, y: high - rise * (first + count) } };
    }),
  };
}
