import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { FacadeFrame, ProfilePoint } from "./parts";

export type ProjectingBox = Readonly<{ x: number; width: number; profile: readonly ProfilePoint[]; material: FacadeMaterial }>;

export function addProjectingBox(kit: Kit, frame: FacadeFrame, { x, width, profile, material }: ProjectingBox): void {
  const [left, right] = [x - width / 2, x + width / 2];
  const [first, ...rest] = profile;
  if (first === undefined) return;
  const strips = profile.slice(1).map((high, index) => {
    const low = profile[index] ?? high;
    return [[left, low.y, low.out], [right, low.y, low.out], [right, high.y, high.out], [left, high.y, high.out]] as const;
  });
  const cheeks = rest.slice(1).flatMap((high, index) => {
    const low = rest[index] ?? high;
    return [
      [[right, first.y, first.out], [right, high.y, high.out], [right, low.y, low.out], [right, first.y, first.out]],
      [[left, first.y, first.out], [left, low.y, low.out], [left, high.y, high.out], [left, first.y, first.out]],
    ] as const;
  });
  kit.add(material, quadsGeometry(strips), frame.matrix);
  kit.add(material, trianglesOf(cheeks), frame.matrix);
}

type Corner = readonly [number, number, number];
const trianglesOf = (cheeks: readonly (readonly [Corner, Corner, Corner, Corner])[]) => {
  const geometry = quadsGeometry(cheeks);
  const normal = geometry.getAttribute("normal");
  for (let vertex = 0; vertex < normal.count; vertex += 6) {
    for (let spare = 3; spare < 6; spare++) normal.setXYZ(vertex + spare, normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
  }
  return geometry;
};
