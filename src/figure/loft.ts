import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Uint16BufferAttribute, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { requirePresent } from "../invariant";
import { BONES } from "./skeleton";
import type { Bone } from "./skeleton";

export type Ring = Readonly<{ at: readonly [number, number, number]; wide: number; deep: number; square?: number; tilt?: number }>;
export type Weights = readonly (readonly [Bone, number])[];
export type Along = "up" | "ahead";
type Cloth = Readonly<{
  color: number; smooth?: number; round?: number; along?: Along; capped?: boolean;
  shape?: (angle: number, along: number, place: Vector3) => number; shade?: (angle: number, along: number, place: Vector3) => number; dye?: (angle: number, place: Vector3) => number; bones: (place: Vector3) => Weights;
}>;

const { lerp } = MathUtils;
const ROUND = 20;
const SMOOTH = 5;

export function loft(rings: readonly Ring[], { color, smooth = SMOOTH, round = ROUND, along = "up", capped = true, shape = () => 0, shade = () => 1, dye = () => color, bones }: Cloth): BufferGeometry {
  const fine = refined(rings, smooth);
  const places: Vector3[] = [];
  const colors: number[] = [];
  const add = (place: Vector3, { light, dyed }: Readonly<{ light: number; dyed: number }>): void => {
    const base = new Color(dyed);
    places.push(place);
    colors.push(base.r * light, base.g * light, base.b * light);
  };
  fine.forEach((ring, index) => {
    const share = index / (fine.length - 1);
    for (let step = 0; step < round; step++) {
      const angle = (step / round) * Math.PI * 2;
      const bare = pointOn(ring, { angle, along, out: 0 });
      add(pointOn(ring, { angle, along, out: shape(angle, share, bare) }), { light: shade(angle, share, bare), dyed: dye(angle, bare) });
    }
  });
  const faces: number[] = [];
  for (let row = 0; row < fine.length - 1; row++) {
    for (let step = 0; step < round; step++) {
      const [a, b] = [row * round + step, row * round + ((step + 1) % round)];
      faces.push(a, a + round, b, b, a + round, b + round);
    }
  }
  if (capped) {
    for (const [ring, isLast] of [[0, false], [fine.length - 1, true]] as const) {
      const middle = places.length;
      const end = new Vector3(...requirePresent(fine[ring], "end of a loft").at);
      add(end, { light: shade(0, isLast ? 1 : 0, end), dyed: dye(0, end) });
      for (let step = 0; step < round; step++) {
        const [a, b] = [ring * round + step, ring * round + ((step + 1) % round)];
        faces.push(...(isLast ? [a, middle, b] : [a, b, middle]));
      }
    }
  }
  return skinned(places, { colors, faces: isInsideOut(rings, along) ? turnedOver(faces) : faces, bones });
}

function isInsideOut(rings: readonly Ring[], along: Along): boolean {
  const [first, last] = [requirePresent(rings[0], "first ring").at, requirePresent(rings.at(-1), "last ring").at];
  return along === "up" ? last[1] > first[1] : last[2] > first[2];
}

const turnedOver = (faces: readonly number[]): readonly number[] => faces.map((_, index) => faces[index - (index % 3) + ([0, 2, 1][index % 3] ?? 0)] ?? 0);

export function skinned(places: readonly Vector3[], { colors, faces, bones }: Readonly<{ colors: readonly number[]; faces: readonly number[]; bones: (place: Vector3) => Weights }>): BufferGeometry {
  const shape = new BufferGeometry();
  const held = places.map((place) => weightsOfFour(bones(place)));
  shape.setAttribute("position", new Float32BufferAttribute(places.flatMap(({ x, y, z }) => [x, y, z]), 3));
  shape.setAttribute("color", new Float32BufferAttribute([...colors], 3));
  shape.setAttribute("skinIndex", new Uint16BufferAttribute(held.flatMap(({ indices }) => indices), 4));
  shape.setAttribute("skinWeight", new Float32BufferAttribute(held.flatMap(({ shares }) => shares), 4));
  shape.setIndex([...faces]);
  shape.computeVertexNormals();
  return shape;
}

function weightsOfFour(weights: Weights): Readonly<{ indices: readonly number[]; shares: readonly number[] }> {
  const whole = weights.reduce((sum, [, share]) => sum + share, 0) || 1;
  const four = Array.from({ length: 4 }, (_, index) => weights[index] ?? (["hips", 0] as const));
  return { indices: four.map(([bone]) => BONES.indexOf(bone)), shares: four.map(([, share]) => share / whole) };
}

export function pointOn({ at: [x, y, z], wide, deep, square = 1, tilt = 0 }: Ring, { angle, along, out }: Readonly<{ angle: number; along: Along; out: number }>): Vector3 {
  const [side, other] = [rounded(Math.cos(angle), square), rounded(Math.sin(angle), square)];
  const outward = new Vector3(Math.cos(angle), Math.sin(angle), 0);
  const [right, up] = [side * wide + outward.x * out, other * deep + outward.y * out];
  return along === "up" ? new Vector3(x + right, y - up * tilt, z - up) : new Vector3(x + right, y + up, z);
}

const rounded = (part: number, square: number): number => Math.sign(part) * Math.abs(part) ** square;

export function refined(rings: readonly Ring[], smooth: number): readonly Ring[] {
  const at = (index: number): Ring => requirePresent(rings[Math.min(rings.length - 1, Math.max(0, index))], "ring of a loft");
  return rings.flatMap((ring, index) => (index === rings.length - 1 ? [ring] : Array.from({ length: smooth }, (_, step) => between([at(index - 1), ring, at(index + 1), at(index + 2)], step / smooth))));
}

export function ringAt(falling: readonly Ring[], y: number): Ring {
  const below = falling.findIndex(({ at: [, height] }) => height <= y);
  const [from, to] = [requirePresent(falling[Math.max(0, below - 1)], "ring above"), requirePresent(falling[Math.max(0, below)], "ring below")];
  const share = from === to ? 0 : (from.at[1] - y) / (from.at[1] - to.at[1]);
  return { at: [lerp(from.at[0], to.at[0], share), y, lerp(from.at[2], to.at[2], share)], wide: lerp(from.wide, to.wide, share), deep: lerp(from.deep, to.deep, share), square: lerp(from.square ?? 1, to.square ?? 1, share) };
}

function between([before, from, to, after]: readonly [Ring, Ring, Ring, Ring], share: number): Ring {
  const curve = (pick: (ring: Ring) => number): number => {
    const [a, b, c, d] = [pick(before), pick(from), pick(to), pick(after)];
    const [low, high] = [Math.min(b, c), Math.max(b, c)];
    const value = 0.5 * (2 * b + (c - a) * share + (2 * a - 5 * b + 4 * c - d) * share ** 2 + (3 * b - a - 3 * c + d) * share ** 3);
    const slack = (high - low) * 0.12;
    return Math.min(high + slack, Math.max(low - slack, value));
  };
  return { at: [curve(({ at: [x] }) => x), curve(({ at: [, y] }) => y), curve(({ at: [, , z] }) => z)], wide: curve(({ wide }) => wide), deep: curve(({ deep }) => deep), square: curve(({ square = 1 }) => square), tilt: curve(({ tilt = 0 }) => tilt) };
}

export function joined(parts: readonly BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries([...parts]);
  for (const part of parts) part.dispose();
  return requirePresent(whole, "joined shape");
}

