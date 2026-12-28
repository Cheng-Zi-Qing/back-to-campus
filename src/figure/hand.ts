import { Color, MathUtils, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { grown, skinOver } from "./flesh";
import type { Bead, Limb, Skin } from "./flesh";
import { skinned } from "./loft";
import type { Weights } from "./loft";
import { ASIDE, JOINT, signOf } from "./skeleton";
import type { Side } from "./skeleton";

type Finger = Readonly<{ z: number; knuckle: number; long: number; thick: number; curl: number; leans: number }>;
type Hand = Readonly<{ skin: Skin; shades: readonly Color[] }>;

const { smoothstep, degToRad } = MathUtils;
const FINGERS: readonly Finger[] = [
  { z: -0.0295, knuckle: 0.095, long: 0.098, thick: 0.0092, curl: 0.85, leans: 0.05 }, { z: -0.0095, knuckle: 0.1, long: 0.109, thick: 0.0095, curl: 1, leans: 0.01 },
  { z: 0.0105, knuckle: 0.096, long: 0.101, thick: 0.009, curl: 1.15, leans: -0.03 }, { z: 0.0285, knuckle: 0.087, long: 0.08, thick: 0.0079, curl: 1.3, leans: -0.07 },
];
const BONES_OF_FINGER = [{ share: 0.45, bend: degToRad(17) }, { share: 0.3, bend: degToRad(27) }, { share: 0.25, bend: degToRad(13) }] as const;
const THUMB = [[-0.006, 0.028, -0.019, 0.0145], [-0.017, 0.062, -0.043, 0.0125], [-0.023, 0.094, -0.0535, 0.0102], [-0.0265, 0.119, -0.055, 0.0084]] as const;
const HEELS = [[[-0.008, 0.03, -0.012, 0.0135], [-0.012, 0.066, -0.03, 0.0125]], [[-0.005, 0.03, 0.017, 0.013], [-0.006, 0.07, 0.026, 0.0115]]] as const;
const WRIST = { apart: 0.0088, radius: 0.0222, from: -0.05, to: 0.012 } as const;
const MELTS = 0.006;
const WITHIN = { wrist: 0.006, palm: 0.005 } as const;
const CELL = 0.0026;
const BOX = { min: new Vector3(-0.072, -0.225, -0.074), max: new Vector3(0.032, 0.032, 0.05) };
const JOINS_ARM = { from: -0.004, until: 0.026 } as const;
const FELT = 0.007;
const NAIL = { from: 0.35, wide: 0.62, tint: 0xd9a08c } as const;

const bead = ([x, down, z, radius]: readonly [number, number, number, number]): Bead => ({ at: new Vector3(x, -down, z), radius });

function jointsOf({ z, knuckle, long, thick, curl, leans }: Finger): readonly Bead[] {
  let [angle, place] = [0, new Vector3(0, -knuckle, z)];
  return [{ at: place, radius: thick * 1.08 }, ...BONES_OF_FINGER.map(({ share, bend }, index) => {
    angle += bend * curl;
    place = place.clone().add(new Vector3(-Math.sin(angle), -Math.cos(angle), leans).normalize().multiplyScalar(long * share - (index === 2 ? thick * 0.8 : 0)));
    return { at: place, radius: thick * ([0.98, 0.9, 0.8][index] ?? 1) };
  })];
}

const linked = (beads: readonly Bead[]): readonly Limb[] => beads.slice(1).map((to, index) => [beads[index] ?? to, to] as const);

function modelled(skinColor: number): Hand {
  const fingers = FINGERS.map(jointsOf);
  const thumb = THUMB.map(bead);
  const palm = FINGERS.map(({ z, knuckle, thick }): Limb => [bead([0, 0.008, z * 0.5, 0.0165]), bead([0, knuckle, z, thick * 1.2])]);
  const wrist = [-1, 1].map((way): Limb => [bead([0, WRIST.from, way * WRIST.apart, WRIST.radius]), bead([0, WRIST.to, way * WRIST.apart, WRIST.radius * 0.94])]);
  const heels = HEELS.map(([from, to]): Limb => [bead(from), bead(to)]);
  const depth = grown([
    { limbs: wrist, melts: WITHIN.wrist }, { limbs: palm, melts: WITHIN.palm }, ...heels.map((limb) => ({ limbs: [limb], melts: 0 })),
    ...[thumb, ...fingers].map((beads) => ({ limbs: linked(beads), melts: 0 })),
  ], MELTS);
  const skin = skinOver(depth, BOX, CELL);
  const [plain, nail] = [new Color(skinColor), new Color(NAIL.tint)];
  const tips = [...fingers, thumb].map((beads) => ({ from: beads.at(-2), to: beads.at(-1) }));
  const joints = fingers.flatMap((beads) => beads.slice(0, 3));
  const outOf = (place: Vector3): Vector3 => {
    const slope = (axis: Vector3): number => depth(place.clone().addScaledVector(axis, 0.001)) - depth(place.clone().addScaledVector(axis, -0.001));
    return new Vector3(slope(new Vector3(1, 0, 0)), slope(new Vector3(0, 1, 0)), slope(new Vector3(0, 0, 1))).normalize();
  };
  const shades = skin.places.map((place) => {
    const out = outOf(place);
    const open = smoothstep(depth(place.clone().addScaledVector(out, FELT)) / FELT, 0.1, 0.95);
    const onKnuckle = Math.max(0, ...joints.map(({ at, radius }) => Math.exp(-((place.distanceTo(at) / (radius * 1.25)) ** 4)))) * smoothstep(out.x, 0.2, 0.7);
    const onNail = Math.max(0, ...tips.map(({ from, to }, index) => {
      if (from === undefined || to === undefined) return 0;
      const way = to.at.clone().sub(from.at).normalize();
      const back = (index === tips.length - 1 ? new Vector3(0.55, 0.1, -0.85) : new Vector3(1, 0, 0)).addScaledVector(way, -way.x).normalize();
      const off = place.clone().sub(to.at);
      return smoothstep(off.dot(way) / to.radius, -1.15, -0.85) * (1 - smoothstep(off.length() / to.radius, 1.6, 1.9)) * smoothstep(out.dot(back), NAIL.wide, NAIL.wide + 0.16);
    }));
    const inPalm = smoothstep(-out.x, 0.2, 0.8);
    return plain.clone().multiply(new Color(1 + 0.03 * inPalm, 1 - 0.07 * Math.max(onKnuckle, inPalm * 0.8), 1 - 0.09 * Math.max(onKnuckle, inPalm * 0.7))).lerp(nail, onNail * 0.75).multiplyScalar(0.58 + 0.42 * open);
  });
  return { skin, shades };
}

const made = new Map<number, Hand>();
const handOf = (skinColor: number): Hand => {
  const known = made.get(skinColor) ?? modelled(skinColor);
  made.set(skinColor, known);
  return known;
};

export function hand(side: Side, { skin: skinColor, onArm = (place) => place }: Readonly<{ skin: number; onArm?: (place: Vector3) => Vector3 }>, bones: (place: Vector3) => Weights): BufferGeometry {
  const { skin, shades } = handOf(skinColor);
  const out = signOf(side);
  const plain = new Color(skinColor);
  const joinsArm = (y: number): number => smoothstep(y, JOINS_ARM.from, JOINS_ARM.until);
  const places = skin.places.map(({ x, y, z }) => {
    const own = new Vector3(out * (ASIDE.shoulder + x), JOINT.wrist + y, z);
    return own.clone().lerp(onArm(own), joinsArm(y));
  });
  const colors = shades.flatMap((shade, index) => shade.clone().lerp(plain, joinsArm(skin.places[index]?.y ?? 0)).toArray());
  const faces = out > 0 ? skin.faces : skin.faces.map((_, index) => skin.faces[index - (index % 3) + ([0, 2, 1][index % 3] ?? 0)] ?? 0);
  return skinned(places, { colors, faces, bones });
}
