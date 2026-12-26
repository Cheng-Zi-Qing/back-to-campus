import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";

export type Eave = Readonly<{ high: number; deep: number; material: FacadeMaterial }>;

export const clockwise = (outline: readonly PlanPoint[]): readonly PlanPoint[] => {
  const turn = outline.reduce((sum, { x, z }, index) => {
    const next = requirePresent(outline[(index + 1) % outline.length], "next corner");
    return sum + x * next.z - next.x * z;
  }, 0);
  return turn > 0 ? outline : outline.toReversed();
};

export function addEaveBoards(kit: Kit, { outline, eaves, eave: { high, deep, material }, edges }: Readonly<{ outline: readonly PlanPoint[]; eaves: number; eave: Eave; edges?: readonly number[] }>): void {
  const corners = clockwise(outline);
  for (const edge of edges ?? corners.keys()) {
    const frame = facadeFrame(requirePresent(corners[edge], "corner"), requirePresent(corners[(edge + 1) % corners.length], "next corner"));
    addBox(kit, frame, material, { x: frame.width / 2, bottom: eaves - high, top: eaves, width: frame.width, back: -deep, front: 0 });
  }
}
