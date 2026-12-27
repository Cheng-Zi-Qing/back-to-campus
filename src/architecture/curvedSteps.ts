import { requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type StepHead = Readonly<{ x: number; z: number; top: number; foot: number }>;
export type CurvedFlight = Readonly<{ head: readonly StepHead[]; risers: number; tread: number }>;
export type StepSpot = Readonly<{ x: number; y: number; z: number }>;
type Corner = readonly [number, number, number];
const SUNK = 0.3;

export const stepLines = ({ head, risers, tread }: CurvedFlight): readonly (readonly StepSpot[])[] =>
  Array.from({ length: risers }, (_, step) => offsetPath(head, false, step * tread).map(({ x, z }, index) => {
    const { top, foot } = requirePresent(head[index], "step head");
    return { x, y: top - ((top - foot) * step) / risers, z };
  }));

export function addCurvedSteps(kit: Kit, { landing, material, ...flight }: CurvedFlight & Readonly<{ landing: number; material: FacadeMaterial }>): void {
  const { head } = flight;
  const edges = stepLines(flight);
  const behind = (step: number): readonly PlanPoint[] => (step === 0 ? offsetPath(head, false, -landing) : requirePresent(edges[step - 1], "step above"));
  const foot = (index: number): number => requirePresent(head[index], "step head").foot - SUNK;
  const quads = edges.flatMap((edge, step) => {
    const back = behind(step);
    const [front, rear] = [edge, back].map((line) => (index: number, isTop: boolean): Corner => {
      const [{ x, z }, { y }] = [requirePresent(line[index], "step corner"), requirePresent(edge[index], "step corner")];
      return [x, isTop ? y : foot(index), z];
    }) as [(index: number, isTop: boolean) => Corner, (index: number, isTop: boolean) => Corner];
    const last = edge.length - 1;
    return [
      ...edge.slice(1).flatMap((_, from) => [
        [front(from, false), front(from + 1, false), front(from + 1, true), front(from, true)] as const,
        [front(from, true), front(from + 1, true), rear(from + 1, true), rear(from, true)] as const,
      ]),
      [rear(0, false), front(0, false), front(0, true), rear(0, true)] as const,
      [front(last, false), rear(last, false), rear(last, true), front(last, true)] as const,
    ];
  });
  kit.add(material, quadsGeometry(quads));
}
