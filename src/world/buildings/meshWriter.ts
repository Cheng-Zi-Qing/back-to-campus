import { BufferGeometry, Color, Float32BufferAttribute } from "three";

export type Spot = readonly [x: number, y: number, z: number];
export type Corners = readonly [Spot, Spot, Spot, Spot];
export type Tint = readonly [red: number, green: number, blue: number];
export type SurfaceKey = "brick" | "stone" | "rubble" | "siding" | "concrete" | "metal" | "paint" | "glass" | "shingle" | "void";
type CornerUv = readonly [u: number, v: number];
export type QuadUv = readonly [left: number, low: number, right: number, high: number] | readonly [CornerUv, CornerUv, CornerUv, CornerUv];
export type Writer = Readonly<{ quad: (corners: Corners, tint: Tint, uv?: QuadUv) => void; geometry: () => BufferGeometry | null }>;
export type Writers = Readonly<Record<SurfaceKey, Writer>>;

export const SURFACE_KEYS: readonly SurfaceKey[] = ["brick", "stone", "rubble", "siding", "concrete", "metal", "paint", "glass", "shingle", "void"];
const NO_UV = [0, 0, 1, 1] as const;

export const tintOf = (color: string): Tint => {
  const { r, g, b } = new Color(color);
  return [r, g, b];
};
export const shaded = ([red, green, blue]: Tint, by: number): Tint => [red * by, green * by, blue * by];

function cornerUvs([a, b, c, d]: QuadUv): number[] {
  if (typeof a === "number" && typeof b === "number" && typeof c === "number" && typeof d === "number") return [a, b, c, b, c, d, a, d];
  return [a, b, c, d].flat();
}

export function createWriter(): Writer {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  return {
    quad: ([a, b, c, d], [red, green, blue], uv = NO_UV) => {
      const [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(nx, ny, nz) || 1;
      const first = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      for (let corner = 0; corner < 4; corner++) {
        normals.push(nx / size, ny / size, nz / size);
        colors.push(red, green, blue);
      }
      uvs.push(...cornerUvs(uv));
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    geometry: () => {
      if (indices.length === 0) return null;
      const geometry = new BufferGeometry()
        .setAttribute("position", new Float32BufferAttribute(positions, 3))
        .setAttribute("normal", new Float32BufferAttribute(normals, 3))
        .setAttribute("color", new Float32BufferAttribute(colors, 3))
        .setAttribute("uv", new Float32BufferAttribute(uvs, 2));
      return geometry.setIndex(indices);
    },
  };
}

export const createWriters = (): Writers => Object.fromEntries(SURFACE_KEYS.map((key) => [key, createWriter()])) as Record<SurfaceKey, Writer>;

export type Frame = Readonly<{ at: (along: number, y: number, out: number) => Spot }>;

export function wallFrame(from: Readonly<{ x: number; z: number }>, to: Readonly<{ x: number; z: number }>): Frame & Readonly<{ length: number }> {
  const length = Math.hypot(from.x - to.x, from.z - to.z);
  const [rightX, rightZ] = [(from.x - to.x) / length, (from.z - to.z) / length];
  return { length, at: (along, y, out) => [to.x + rightX * along - rightZ * out, y, to.z + rightZ * along + rightX * out] };
}

export type BoxSpan = Readonly<{ left: number; right: number; bottom: number; top: number; back: number; front: number }>;

export function writeBox(writer: Writer, { at }: Frame, { left, right, bottom, top, back, front }: BoxSpan, tint: Tint): void {
  const uv = [left, bottom, right, top] as const;
  writer.quad([at(left, bottom, front), at(right, bottom, front), at(right, top, front), at(left, top, front)], tint, uv);
  writer.quad([at(left, top, front), at(right, top, front), at(right, top, back), at(left, top, back)], tint, uv);
  writer.quad([at(left, bottom, back), at(right, bottom, back), at(right, bottom, front), at(left, bottom, front)], tint, uv);
  writer.quad([at(left, bottom, back), at(left, bottom, front), at(left, top, front), at(left, top, back)], tint, [back, bottom, front, top]);
  writer.quad([at(right, bottom, front), at(right, bottom, back), at(right, top, back), at(right, top, front)], tint, [back, bottom, front, top]);
}
