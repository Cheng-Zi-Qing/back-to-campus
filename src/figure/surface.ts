import { BufferAttribute, BufferGeometry, Color } from "three";
import type { Vector3 } from "three";

type Patch = Readonly<{ rows: number; round: number; at: (angle: number, share: number) => Vector3; dye: (angle: number, share: number) => Color }>;
type Strip = Readonly<{ rows: number; across: number; faces?: "up" | "down"; at: (aside: number, share: number) => Vector3; dye: (aside: number, share: number) => Color }>;

const spread = (colors: readonly Color[]): BufferAttribute => new BufferAttribute(Float32Array.from(colors.flatMap(({ r, g, b }) => [r, g, b])), 3);

export function tinted(shape: BufferGeometry, color: number): BufferGeometry {
  const one = new Color(color);
  shape.setAttribute("color", spread(Array.from({ length: shape.getAttribute("position").count }, () => one)));
  shape.deleteAttribute("uv");
  return shape;
}

export function patch({ rows, round, at, dye }: Patch): BufferGeometry {
  const spots = Array.from({ length: (rows + 1) * round }, (_, index) => ({ angle: ((index % round) / round) * Math.PI * 2, share: Math.floor(index / round) / rows }));
  const faces = Array.from({ length: rows * round }, (_, index) => {
    const [row, step] = [Math.floor(index / round), index % round];
    const [a, b] = [row * round + step, row * round + ((step + 1) % round)];
    return [a, a + round, b, b, a + round, b + round];
  }).flat();
  return surfaced(spots.map(({ angle, share }) => at(angle, share)), { faces, colors: spots.map(({ angle, share }) => dye(angle, share)) });
}

export function strip({ rows, across, faces: looks = "down", at, dye }: Strip): BufferGeometry {
  const wide = across + 1;
  const spots = Array.from({ length: (rows + 1) * wide }, (_, index) => ({ aside: ((index % wide) / across) * 2 - 1, share: Math.floor(index / wide) / rows }));
  const faces = Array.from({ length: rows * across }, (_, index) => {
    const a = Math.floor(index / across) * wide + (index % across);
    return looks === "down" ? [a, a + wide, a + 1, a + 1, a + wide, a + wide + 1] : [a, a + 1, a + wide, a + 1, a + wide + 1, a + wide];
  }).flat();
  return surfaced(spots.map(({ aside, share }) => at(aside, share)), { faces, colors: spots.map(({ aside, share }) => dye(aside, share)) });
}

function surfaced(places: readonly Vector3[], { faces, colors }: Readonly<{ faces: readonly number[]; colors: readonly Color[] }>): BufferGeometry {
  const shape = new BufferGeometry().setFromPoints([...places]).setIndex([...faces]);
  shape.computeVertexNormals();
  shape.setAttribute("color", spread(colors));
  return shape;
}
