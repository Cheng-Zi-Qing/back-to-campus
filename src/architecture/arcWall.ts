import type { FacadeMaterial, Kit } from "./facade";
import { requirePresent } from "../invariant";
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
