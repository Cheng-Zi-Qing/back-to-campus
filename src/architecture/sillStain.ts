import { PlaneGeometry } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { withGrime } from "./grime";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type SillStain = Readonly<{ x: number; width: number; top: number; drop: number; strength: number; material: FacadeMaterial }>;
const OFF_THE_WALL = 0.012;

export function addSillStain(kit: Kit, frame: FacadeFrame, { x, width, top, drop, strength, material }: SillStain): void {
  const stain = withGrime(new PlaneGeometry(width, drop), (_, y) => (y > 0 ? strength : 0));
  kit.add(material, stain, placedIn(frame, x, top - drop / 2, OFF_THE_WALL));
}
