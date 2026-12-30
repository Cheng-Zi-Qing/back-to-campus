import { evenedNormals } from "./clothNormals";
import { DataTexture, FloatType, MathUtils, NearestFilter, RGBAFormat } from "three";
import { CROUCHES, LEANS, LOWEST } from "./clothMarks";
import clip from "./clips/cloth.json";
import { requirePresent } from "../invariant";

export type Swing = readonly (readonly [row: number, share: number])[];
type Clip = keyof typeof clip.clips;
type Packed = Readonly<{ most: number; bytes: string }>;
type Piece = Readonly<{ places: readonly number[]; faces: Readonly<Partial<Record<string, readonly number[]>>> }>;
export type SwungCloth = Readonly<{ texture: DataTexture; swing: (swing: Swing) => void }>;

export const CLOTH_FROM = { shirt: 0, shorts: clip.counts.shirt } as const;
export const CLOTH_ROW = 256;
const HOLDS = 4;
const POINTS = clip.counts.shirt + clip.counts.shorts;
const HIGH = Math.ceil(POINTS / CLOTH_ROW);
const NEARLY_STILL = 0.001;
const ROWS_FROM = { walk: 0, kick: clip.clips.walk, holds: clip.clips.walk + clip.clips.kick } as const satisfies Readonly<Record<Clip, number>>;
const HOLDS_FROM = { rolling: ROWS_FROM.holds, leaping: ROWS_FROM.holds + CROUCHES.length * LEANS.length, low: ROWS_FROM.holds + CROUCHES.length * LEANS.length + 2 } as const;

const { clamp } = MathUtils;
const shared = (swing: Swing, share: number): Swing => swing.map(([row, own]) => [row, own * share] as const);
function roundAt(name: "walk", along: number): Swing {
  const [frame, part] = [Math.floor(along), along % 1];
  return [[ROWS_FROM[name] + (frame % clip.clips[name]), 1 - part], [ROWS_FROM[name] + ((frame + 1) % clip.clips[name]), part]];
}
function smoothAt(name: "kick", along: number): Swing {
  const [frame, part, long] = [Math.floor(along), along % 1, clip.clips[name]];
  const shares = [(1 - part) ** 3, 3 * part ** 3 - 6 * part ** 2 + 4, -3 * part ** 3 + 3 * part ** 2 + 3 * part + 1, part ** 3];
  return shares.map((share, slot) => [ROWS_FROM[name] + ((frame + slot - 1 + long) % long), share / 6] as const);
}
function betweenMarks(marks: readonly number[], value: number): readonly (readonly [mark: number, share: number])[] {
  const next = Math.max(1, marks.findIndex((mark, index) => index === marks.length - 1 || value <= mark));
  const [low, high] = [marks[next - 1] ?? 0, marks[next] ?? 1];
  const part = clamp((value - low) / (high - low), 0, 1);
  return [[next - 1, 1 - part], [next, part]];
}

export type Worn = Readonly<{ share: number; walk?: Readonly<{ along: number }>; kick?: number; roll?: Readonly<{ lean: number; crouch: number }>; leap?: number; low?: number }>;
export function clothIn({ share, walk, kick, roll, leap, low }: Worn): Swing {
  if (share < NEARLY_STILL) return [];
  const has = (name: Clip): boolean => clip.clips[name] > 0;
  const rows: Swing = [
    ...(walk === undefined || !has("walk") ? [] : roundAt("walk", walk.along)),
    ...(kick === undefined || !has("kick") ? [] : smoothAt("kick", kick * clip.clips.kick)),
    ...(roll === undefined || !has("holds") ? [] : betweenMarks(CROUCHES, roll.crouch).flatMap(([row, high]) => betweenMarks(LEANS, roll.lean).map(([column, wide]) => [HOLDS_FROM.rolling + row * LEANS.length + column, high * wide] as const))),
    ...(leap === undefined || !has("holds") ? [] : betweenMarks([0, 1], leap).map(([row, own]) => [HOLDS_FROM.leaping + row, own] as const)),
    ...(low === undefined || !has("holds") ? [] : [[HOLDS_FROM.low, clamp(low / LOWEST, 0, 1)] as const]),
  ];
  return shared(rows, share);
}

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
  return evenedNormals(normals, faces);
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
    const usual = Math.sqrt(clip.shares.reduce((sum, row) => sum + (row[shape] ?? 0) ** 2, 0) / clip.shares.length);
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

  function fill(swing: Swing): void {
    const whole = swing.reduce((sum, [, share]) => sum + share, 0);
    const rows = swing.map(([row, share]) => [requirePresent(clip.shares[row], "shares of a row"), share] as const);
    for (let index = 0; index < away.length; index++) [away[index], tilt[index]] = [mean[index]! * whole, leans[index]! * whole];
    shapes.forEach((shape, index) => {
      const amount = rows.reduce((sum, [row, share]) => sum + (row[index] ?? 0) * share, 0);
      add(away, shape.away, amount);
      add(tilt, shape.tilt, amount);
    });
    for (let from = 0, to = 0; from < away.length; from += 3, to += HOLDS) for (let axis = 0; axis < 3; axis++) [values[to + axis], values[tilts + to + axis]] = [away[from + axis]!, tilt[from + axis]!];
  }

  return {
    texture,
    swing: (swing) => {
      const seen = swing.filter(([, share]) => share >= NEARLY_STILL);
      if (seen.length === 0 && isStill) return;
      isStill = seen.length === 0;
      fill(seen);
      texture.needsUpdate = true;
    },
  };
}
