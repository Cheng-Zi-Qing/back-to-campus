import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import clip from "./clips/walkCloth.json";
import { requirePresent } from "../invariant";

export type Swing = Readonly<{ along: number; share: number }>;
type Packed = Readonly<{ most: number; bytes: string }>;
type Piece = Readonly<{ places: readonly number[]; faces: Readonly<Partial<Record<string, readonly number[]>>> }>;
export type SwungCloth = Readonly<{ texture: DataTexture; swing: (swing: Swing) => void }>;

export const CLOTH_FROM = { shirt: 0, shorts: clip.counts.shirt } as const;
export const CLOTH_ROW = 256;
const HOLDS = 4;
const POINTS = clip.counts.shirt + clip.counts.shorts;
const HIGH = Math.ceil(POINTS / CLOTH_ROW);
const NEARLY_STILL = 0.001;

function unpacked({ most, bytes }: Packed): Float32Array {
  const text = atob(bytes);
  return Float32Array.from({ length: text.length }, (_, index) => (((text.charCodeAt(index) << 24) >> 24) / clip.full) * most);
}

function normalsOf(places: Float32Array, faces: readonly number[]): Float32Array {
  const normals = new Float32Array(places.length);
  const at = (corner: number, axis: number): number => places[corner * 3 + axis] ?? 0;
  for (let face = 0; face < faces.length; face += 3) {
    const [a, b, c] = [faces[face] ?? 0, faces[face + 1] ?? 0, faces[face + 2] ?? 0];
    const [ux, uy, uz, vx, vy, vz] = [at(b, 0) - at(a, 0), at(b, 1) - at(a, 1), at(b, 2) - at(a, 2), at(c, 0) - at(a, 0), at(c, 1) - at(a, 1), at(c, 2) - at(a, 2)];
    const across = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const corner of [a, b, c]) for (let axis = 0; axis < 3; axis++) normals[corner * 3 + axis] = (normals[corner * 3 + axis] ?? 0) + (across[axis] ?? 0);
  }
  for (let corner = 0; corner < normals.length; corner += 3) {
    const long = Math.hypot(normals[corner] ?? 0, normals[corner + 1] ?? 0, normals[corner + 2] ?? 0) || 1;
    for (let axis = 0; axis < 3; axis++) normals[corner + axis] = (normals[corner + axis] ?? 0) / long;
  }
  return normals;
}

export function createSwungCloth({ rounding, pieces }: Readonly<{ rounding: number; pieces: Readonly<Record<"shirt" | "shorts", Piece>> }>): SwungCloth {
  const rest = Float32Array.from([...pieces.shirt.places, ...pieces.shorts.places], (value) => value / rounding);
  const facesOf = (piece: Piece, from: number): readonly number[] => Object.values(piece.faces).flatMap((own) => (own ?? []).map((corner) => corner + from));
  const faces = [...facesOf(pieces.shirt, CLOTH_FROM.shirt), ...facesOf(pieces.shorts, CLOTH_FROM.shorts)];
  const still = normalsOf(rest, faces);
  const mean = unpacked(clip.mean);
  const worn = rest.map((value, index) => value + (mean[index] ?? 0));
  const wornNormals = normalsOf(worn, faces);
  const shapes = clip.shapes.map((packed, shape) => {
    const away = unpacked(packed);
    const usual = Math.sqrt(clip.shares.reduce((sum, row) => sum + (row[shape] ?? 0) ** 2, 0) / clip.frames);
    const tilted = normalsOf(worn.map((value, index) => value + (away[index] ?? 0) * usual), faces);
    return { away, tilt: tilted.map((value, index) => (value - (wornNormals[index] ?? 0)) / usual) };
  });
  const values = new Float32Array(CLOTH_ROW * HIGH * 2 * HOLDS);
  const texture = Object.assign(new DataTexture(values, CLOTH_ROW, HIGH * 2, RGBAFormat, FloatType), { magFilter: NearestFilter, minFilter: NearestFilter, generateMipmaps: false });
  texture.needsUpdate = true;
  const tilts = CLOTH_ROW * HIGH * HOLDS;
  let isStill = true;

  const [away, tilt] = [new Float32Array(POINTS * 3), new Float32Array(POINTS * 3)];
  const leans = wornNormals.map((value, index) => value - (still[index] ?? 0));

  function add(into: Float32Array, shape: Float32Array, amount: number): void {
    for (let index = 0; index < into.length; index++) into[index]! += shape[index]! * amount;
  }

  function fill(share: number, amounts: readonly number[]): void {
    away.set(mean);
    tilt.set(leans);
    shapes.forEach((shape, index) => { add(away, shape.away, amounts[index] ?? 0); add(tilt, shape.tilt, amounts[index] ?? 0); });
    for (let from = 0, to = 0; from < away.length; from += 3, to += HOLDS) for (let axis = 0; axis < 3; axis++) {
      values[to + axis] = away[from + axis]! * share;
      values[tilts + to + axis] = tilt[from + axis]! * share;
    }
  }

  return {
    texture,
    swing: ({ along, share }) => {
      if (share < NEARLY_STILL && isStill) return;
      isStill = share < NEARLY_STILL;
      const [frame, part] = [Math.floor(along), along % 1];
      const [from, to] = [frame, frame + 1].map((index) => requirePresent(clip.shares[index % clip.frames], "shares of a frame")) as [number[], number[]];
      fill(isStill ? 0 : share, from.map((value, shape) => value + ((to[shape] ?? 0) - value) * part));
      texture.needsUpdate = true;
    },
  };
}
