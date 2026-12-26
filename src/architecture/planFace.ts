import { addBox } from "./facade";
import type { FacadeMaterial, Kit, Side } from "./facade";
import { addGlassGrid } from "./glassGrid";
import type { GlassGrid } from "./glassGrid";
import { facadeFrame, placedIn, wallGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type PlanFace = Readonly<{ side: Side; at: number }>;
export type FaceSpan = Readonly<{ from: number; to: number; bottom: number; top: number }>;
export type FaceBox = FaceSpan & Readonly<{ back: number; front: number }>;
export type FaceWall = FaceSpan & Readonly<{ material: FacadeMaterial; openings?: readonly FaceSpan[]; reveal?: number }>;
export type FaceGrid = FaceSpan & Omit<GlassGrid, "left" | "right" | "bottom" | "top">;

export function frameOn({ side, at }: PlanFace): FacadeFrame {
  switch (side) {
    case "north": return facadeFrame({ x: -1, z: at }, { x: 0, z: at });
    case "south": return facadeFrame({ x: 1, z: at }, { x: 0, z: at });
    case "east": return facadeFrame({ x: at, z: -1 }, { x: at, z: 0 });
    case "west": return facadeFrame({ x: at, z: 1 }, { x: at, z: 0 });
  }
}

export const alongFace = ({ side }: PlanFace, spot: number): number => (side === "north" || side === "east" ? -spot : spot);

export function addFaceBox(kit: Kit, face: PlanFace, material: FacadeMaterial, { from, to, bottom, top, back, front }: FaceBox): void {
  addBox(kit, frameOn(face), material, { x: alongFace(face, (from + to) / 2), width: to - from, bottom, top, back, front });
}

export function addFaceWall(kit: Kit, face: PlanFace, { from, to, bottom, top, material, openings = [], reveal = 0.2 }: FaceWall): void {
  const left = Math.min(alongFace(face, from), alongFace(face, to));
  const holes = openings.map((hole) => ({ x: alongFace(face, (hole.from + hole.to) / 2) - left, width: hole.to - hole.from, bottom: hole.bottom, height: hole.top - hole.bottom }));
  kit.add(material, wallGeometry({ width: to - from, bottom, top, openings: holes, reveal }), placedIn(frameOn(face), left, 0, 0));
}

export function addFaceGrid(kit: Kit, face: PlanFace, { from, to, uprights, ...grid }: FaceGrid): void {
  const [one, other] = [alongFace(face, from), alongFace(face, to)];
  addGlassGrid(kit, frameOn(face), { ...grid, left: Math.min(one, other), right: Math.max(one, other), uprights: uprights.map((spot) => alongFace(face, spot)) });
}
