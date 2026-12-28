import { Color, MathUtils, SphereGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { GEAR_AHEAD, hairShare } from "./head";
import { skinned } from "./loft";
import type { Weights } from "./loft";
import { BONES, JOINT } from "./skeleton";
import type { Bone } from "./skeleton";

export type FittedBody = Readonly<{ rounding: number; sharesOf: number; places: readonly number[]; held: readonly (readonly number[])[]; faces: readonly number[] }>;
type Dyes = Readonly<{ skin: number; hair: number; lips: number; rib: number }>;
type Point = Readonly<{ place: Vector3; bones: Weights }>;

const { smoothstep } = MathUtils;
const COVERED = { from: 0.62, until: 0.985 } as const;
const SOCK_TOP = 0.27;
const BAND = { from: 0.89, bottom: 0.925, top: 1.035, until: 1.065, proud: 0.007 } as const;
const HAIR_FADES = 0.016;
const LIPS = { y: 1.598, half: 0.026, upper: 0.0115, lower: 0.013, ahead: -0.115, parted: -0.1445, seam: 0.009 } as const;
const isInsideMouth = ({ x, y, z }: Vector3): boolean => Math.abs(x) < LIPS.half && Math.abs(y - LIPS.y) < LIPS.seam && z > LIPS.parted + Math.abs(x) * 0.6 && z < LIPS.ahead;
const HOLLOW = { at: new Vector3(0, 1.64, -0.072), size: new Vector3(0.05, 0.062, 0.056), color: 0x120807 } as const;
const ON_ARMS: ReadonlySet<Bone> = new Set(["leftArm", "leftForearm", "leftHand", "rightArm", "rightForearm", "rightHand"]);

function pointsOf({ rounding, sharesOf, places, held }: FittedBody): readonly Point[] {
  return held.map((own, index) => ({
    place: new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / rounding)),
    bones: Array.from({ length: own.length / 2 }, (_, slot) => [requirePresent(BONES[own[slot * 2] ?? 0], "bone"), (own[slot * 2 + 1] ?? 0) / sharesOf] as const),
  }));
}

function facesAmong(faces: readonly number[], isWanted: (corner: number) => boolean): readonly number[] {
  return Array.from({ length: faces.length / 3 }, (_, face) => faces.slice(face * 3, face * 3 + 3)).filter((corners) => corners.every(isWanted)).flat();
}

function lipsAt({ x, y, z }: Vector3): number {
  if (z > LIPS.ahead || Math.abs(x) > LIPS.half) return 0;
  const across = Math.sqrt(1 - (x / LIPS.half) ** 2);
  return smoothstep(y, LIPS.y - LIPS.lower * across - 0.002, LIPS.y - LIPS.lower * across + 0.001) * (1 - smoothstep(y, LIPS.y + LIPS.upper * across - 0.001, LIPS.y + LIPS.upper * across + 0.002));
}

export function humanSkin(body: FittedBody, { skin, hair, lips, rib }: Dyes): readonly BufferGeometry[] {
  const points = pointsOf(body);
  const [bare, dark, red, band] = [skin, hair, lips, rib].map((color) => new Color(color)) as [Color, Color, Color, Color];
  const isOnArm = points.map(({ bones }) => bones.reduce((sum, [bone, share]) => sum + (ON_ARMS.has(bone) ? share : 0), 0) > 0.5);
  const isSeen = (corner: number): boolean => {
    const y = points[corner]?.place.y ?? 0;
    return isOnArm[corner] === true || (y > SOCK_TOP && y < COVERED.from) || y > COVERED.until;
  };
  const isBand = (corner: number): boolean => {
    const y = points[corner]?.place.y ?? 0;
    return isOnArm[corner] !== true && y > BAND.from && y < BAND.until;
  };
  const dyed = points.flatMap(({ place }) => {
    if (place.y < JOINT.head) return bare.toArray();
    if (isInsideMouth(place)) return red.clone().multiplyScalar(0.25).toArray();
    return bare.clone().lerp(red, 0.7 * lipsAt(place)).lerp(dark, hairShare(Math.atan2(place.x, GEAR_AHEAD - place.z), place.y, HAIR_FADES)).toArray();
  });
  const bonesOf = new Map(points.map(({ place, bones }) => [place, bones]));
  const flesh = skinned(points.map(({ place }) => place), { colors: dyed, faces: facesAmong(body.faces, isSeen), bones: (place) => bonesOf.get(place) ?? [] });
  const out = flesh.getAttribute("normal");
  const proud = points.map(({ place }, index) => place.clone().add(new Vector3().fromBufferAttribute(out, index).setY(0).multiplyScalar(BAND.proud))).map((place) => place.setY(MathUtils.clamp(place.y, BAND.bottom, BAND.top)));
  const held = new Map(proud.map((place, index) => [place, points[index]?.bones ?? []]));
  const waist = skinned(proud, { colors: proud.flatMap(() => band.toArray()), faces: facesAmong(body.faces, isBand), bones: (place) => held.get(place) ?? [] });
  return [flesh, waist, hollow()];
}

function hollow(): BufferGeometry {
  const ball = new SphereGeometry(1, 20, 14).scale(...HOLLOW.size.toArray()).translate(...HOLLOW.at.toArray());
  const at = ball.getAttribute("position");
  const places = Array.from({ length: at.count }, (_, index) => new Vector3().fromBufferAttribute(at, index));
  const color = new Color(HOLLOW.color).toArray();
  return skinned(places, { colors: places.flatMap(() => color), faces: Array.from(ball.getIndex()?.array ?? []), bones: () => [["head", 1]] });
}
