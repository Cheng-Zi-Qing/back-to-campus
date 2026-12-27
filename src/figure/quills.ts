import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import { onAtlas } from "./featherAtlas";
import type { FeatherKind } from "./featherAtlas";

export type Quill = Readonly<{
  root: Vector3; along: Vector3; up: Vector3; long: number; wide: number; variant: number;
  over?: FeatherKind; under?: FeatherKind; curl?: number; isFinger?: boolean; rows?: number;
}>;

const { smoothstep } = MathUtils;
const ACROSS = 4;
const ROWS = 6;
const CAMBER = 0.09;
const FINGER = { from: 0.42, to: 0.56, narrows: 0.42 } as const;

function placesOf({ root, along, up, long, wide, curl = 0.05, isFinger = false }: Quill, rows: number): readonly (readonly [Vector3, number, number])[] {
  const across = along.clone().cross(up).normalize();
  return Array.from({ length: (rows + 1) * (ACROSS + 1) }, (_, index) => {
    const [aside, share] = [((index % (ACROSS + 1)) / ACROSS) * 2 - 1, Math.floor(index / (ACROSS + 1)) / rows];
    const full = Math.min(1, 0.45 + share * 3) * Math.sqrt(Math.max(0, 1 - share ** 7)) * (isFinger ? 1 - FINGER.narrows * smoothstep(share, FINGER.from, FINGER.to) : 1);
    const rise = curl * long * share * share - CAMBER * wide * aside * aside * full - 0.03 * wide * aside;
    return [root.clone().addScaledVector(along, long * share).addScaledVector(across, aside * full * wide * 0.5).addScaledVector(up, rise), aside, share] as const;
  });
}

const facesOf = (rows: number, { first, isOver }: Readonly<{ first: number; isOver: boolean }>): readonly number[] => Array.from({ length: rows * ACROSS }, (_, index) => {
  const a = first + Math.floor(index / ACROSS) * (ACROSS + 1) + (index % ACROSS);
  const [b, c, d] = [a + 1, a + ACROSS + 1, a + ACROSS + 2];
  return isOver ? [a, b, c, b, d, c] : [a, c, b, b, c, d];
}).flat();

export function plumageOf(quills: readonly Quill[]): BufferGeometry {
  const [places, spots, faces]: [number[], number[], number[]] = [[], [], []];
  for (const quill of quills) {
    const { over, under, variant, rows = ROWS } = quill;
    const laid = placesOf(quill, rows);
    for (const [kind, isOver] of [[over, true], [under, false]] as const) {
      if (kind === undefined) continue;
      faces.push(...facesOf(rows, { first: places.length / 3, isOver }));
      for (const [{ x, y, z }, aside, share] of laid) {
        places.push(x, y, z);
        spots.push(...onAtlas(kind, { aside, share, variant }));
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(places, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(spots, 2));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}
