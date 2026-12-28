import { Color, CatmullRomCurve3, Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { joined } from "./loft";
import { JOINT } from "./skeleton";
import { patch, strip, tinted } from "./surface";

type Paint = Readonly<{ skin: number; hair: number; cap: number; brim: number; shades: number; lips: number }>;
type Level = readonly [y: number, front: number, back: number, wide: number];

const { lerp, smoothstep, clamp } = MathUtils;
export const LEVELS: readonly Level[] = [
  [1.78, -0.02, -0.02, 0], [1.778, -0.05, 0.01, 0.028], [1.768, -0.076, 0.042, 0.05], [1.75, -0.097, 0.065, 0.066], [1.728, -0.11, 0.078, 0.0745], [1.705, -0.1145, 0.0845, 0.078], [1.684, -0.1145, 0.0855, 0.0775],
  [1.667, -0.106, 0.083, 0.0755], [1.648, -0.106, 0.078, 0.0735], [1.628, -0.107, 0.069, 0.0705], [1.608, -0.106, 0.058, 0.067], [1.59, -0.107, 0.046, 0.0625], [1.574, -0.102, 0.032, 0.0565], [1.558, -0.105, 0.016, 0.047], [1.548, -0.1, 0.004, 0.036], [1.542, -0.082, -0.012, 0.022], [1.54, -0.05, -0.04, 0],
];
export const GEAR_AHEAD = -0.029;
const HAIR = { stands: 0.0045, front: 1.735, temple: 1.665, nape: 1.598 } as const;
const CAP = { front: 1.708, back: 1.678, above: 0.0085, taller: 0.012 } as const;
const BRIM = { half: 1.02, long: 0.074, droops: 0.017, falls: 0.013, thick: 0.004 } as const;
const SHADES = { half: 1.12, up: 1.676, down: 1.6385, off: 0.0065, bridge: 0.13 } as const;
const EAR = { y: 1.642, z: -0.004 } as const;

const MOUTH = { y: 1.587, half: 0.0255, upper: 0.0078, lower: 0.0098 } as const;
const STUBBLE = 0x6b5346;

const bump = (value: number, middle: number, width: number): number => Math.exp(-(((value - middle) / width) ** 2));

function levelAt(share: number): Level {
  const spot = clamp(share, 0, 1) * (LEVELS.length - 1);
  const from = Math.min(LEVELS.length - 2, Math.floor(spot));
  const at = (index: number): Level => requirePresent(LEVELS[clamp(index, 0, LEVELS.length - 1)], "level of the head");
  const [before, low, high, after, part] = [at(from - 1), at(from), at(from + 1), at(from + 2), spot - from];
  const smooth = (one: number): number => {
    const [a, b, c, d] = [before[one] ?? 0, low[one] ?? 0, high[one] ?? 0, after[one] ?? 0];
    return 0.5 * (2 * b + (c - a) * part + (2 * a - 5 * b + 4 * c - d) * part ** 2 + (3 * b - a - 3 * c + d) * part ** 3);
  };
  return [smooth(0), smooth(1), smooth(2), Math.max(0, smooth(3))];
}

const shareOf = (y: number): number => {
  let [low, high] = [0, 1];
  for (let round = 0; round < 16; round++) {
    const half = (low + high) / 2;
    if (levelAt(half)[0] > y) low = half;
    else high = half;
  }
  return (low + high) / 2;
};

function featureAt(x: number, y: number): number {
  const beside = Math.abs(x);
  const nose = y > 1.612 ? 0.0235 * smoothstep(1.668 - y, 0, 0.054) : 0.0235 * smoothstep(y, 1.6005, 1.612);
  const noseWide = lerp(0.0085, 0.0135, smoothstep(1.665 - y, 0, 0.05));
  const lips = 0.0052 * bump(y, 1.5935, 0.0055) + 0.0062 * bump(y, 1.5805, 0.006) - 0.003 * bump(y, 1.587, 0.0022);
  return nose * Math.exp(-((beside / noseWide) ** 2)) + 0.004 * bump(beside, 0.0135, 0.005) * bump(y, 1.611, 0.007) + lips * bump(beside, 0, 0.0205) - 0.0022 * bump(beside, 0.0275, 0.004) * bump(y, 1.587, 0.004) - 0.0012 * bump(y, 1.5705, 0.0065) * bump(beside, 0, 0.018)
    - 0.009 * bump(beside, 0.031, 0.015) * bump(y, 1.663, 0.011) + 0.003 * bump(y, 1.683, 0.007) * bump(beside, 0.028, 0.02) + 0.0035 * bump(beside, 0.05, 0.014) * bump(y, 1.638, 0.014) + 0.004 * bump(beside, 0, 0.014) * bump(y, 1.556, 0.009);
}

function skullAt(yaw: number, share: number): Vector3 {
  const [y, front, back, wide] = levelAt(share);
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const [aside, ahead] = [Math.sin(yaw), -Math.cos(yaw)];
  const square = 1 + 0.045 * Math.sin(2 * yaw) ** 2;
  const place = new Vector3(aside * wide * square, y, middle + ahead * deep * square);
  return ahead < 0 ? place.setZ(place.z - featureAt(place.x, y) * smoothstep(-ahead, 0.1, 0.5)) : place;
}

const outFrom = (place: Vector3): Vector3 => new Vector3(place.x, (place.y - 1.68) * 0.7, place.z + 0.015).normalize();
const skullAtHeight = (yaw: number, y: number, off: number): Vector3 => {
  const place = skullAt(yaw, shareOf(y));
  return place.addScaledVector(outFrom(place), off);
};

function hairAt(yaw: number, y: number): number {
  const behind = (1 - Math.cos(yaw)) / 2;
  const line = behind > 0.45 ? lerp(HAIR.temple - 0.02, HAIR.nape, smoothstep(behind, 0.5, 0.72)) : lerp(HAIR.front, HAIR.temple - 0.02, smoothstep(behind, 0.3, 0.42));
  return smoothstep(y, line - 0.004, line + 0.006);
}

export function hairShare(yaw: number, y: number, fades: number): number {
  const behind = (1 - Math.cos(yaw)) / 2;
  const line = behind > 0.45 ? lerp(HAIR.temple - 0.02, HAIR.nape, smoothstep(behind, 0.5, 0.72)) : lerp(HAIR.front, HAIR.temple - 0.02, smoothstep(behind, 0.3, 0.42));
  return smoothstep(y, line - fades, line + fades);
}

const denserInFront = (even: number): number => even - 0.68 * Math.sin(even);

function faceDye({ x, y }: Vector3, { bare, mouth }: Readonly<{ bare: Color; mouth: Color }>): Color {
  const beside = Math.abs(x);
  const across = Math.sqrt(Math.max(0, 1 - (beside / MOUTH.half) ** 2));
  const bow = 1 - 0.16 * bump(beside, 0, 0.004);
  const [top, bottom] = [MOUTH.y + MOUTH.upper * across ** 1.3 * bow, MOUTH.y - MOUTH.lower * across];
  const upper = smoothstep(y, MOUTH.y - 0.0004, MOUTH.y + 0.0004) * (1 - smoothstep(y, top - 0.0008, top + 0.0008));
  const lower = smoothstep(y, bottom - 0.0012, bottom + 0.0012) * (1 - smoothstep(y, MOUTH.y - 0.0004, MOUTH.y + 0.0004));
  const inMouth = beside < MOUTH.half ? 1 : 0;
  const parted = bump(y, MOUTH.y, 0.0011) * (1 - smoothstep(beside, MOUTH.half - 0.003, MOUTH.half + 0.002));
  const nostril = bump(beside, 0.0075, 0.0032) * bump(y, 1.6035, 0.0022);
  const underLip = bump(y, MOUTH.y - 0.0145, 0.004) * bump(beside, 0, 0.014);
  const cheek = bump(beside, 0.047, 0.02) * bump(y, 1.632, 0.018);
  const beard = (1 - smoothstep(y, 1.598, 1.616)) * smoothstep(y, 1.535, 1.555);
  const shaven = bare.clone().lerp(new Color(STUBBLE), 0.2 * beard);
  return shaven.lerp(mouth, inMouth * (0.75 * upper + 0.5 * lower)).multiply(new Color(1 + 0.04 * cheek, 1 - 0.07 * cheek, 1 - 0.07 * cheek))
    .multiplyScalar((1 - 0.62 * parted) * (1 - 0.6 * nostril) * (1 - 0.16 * underLip));
}

function headShape({ skin, hair, lips }: Paint): BufferGeometry {
  const [bare, dark, mouth] = [new Color(skin), new Color(hair), new Color(lips)];
  return patch({
    rows: 200, round: 132,
    at: (even, share) => {
      const angle = denserInFront(even);
      const place = skullAt(-angle, share);
      return place.addScaledVector(outFrom(place), HAIR.stands * hairAt(-angle, place.y));
    },
    dye: (even, share) => {
      const angle = denserInFront(even);
      const place = skullAt(-angle, share);
      const strand = 0.86 + 0.14 * Math.sin(angle * 90 + place.y * 240);
      const face = Math.cos(angle) > 0 ? faceDye(place, { bare, mouth }) : bare.clone();
      return face.lerp(dark.clone().multiplyScalar(strand), hairAt(-angle, place.y));
    },
  });
}

function ear(side: number, skin: number): readonly BufferGeometry[] {
  const lay = (part: BufferGeometry): BufferGeometry => part.rotateX(-0.14).rotateY(side * 0.24).translate(side * 0.0755, EAR.y, EAR.z);
  const ringOf = (places: readonly (readonly [number, number])[], out: number): CatmullRomCurve3 => new CatmullRomCurve3(places.map(([z, y]) => new Vector3(side * out, y, z)), true);
  const rim = ringOf([[-0.011, 0.012], [-0.006, 0.028], [0.006, 0.0315], [0.0165, 0.022], [0.0165, 0.004], [0.009, -0.014], [0.001, -0.028], [-0.0085, -0.027], [-0.011, -0.01]], 0.0045);
  const fold = ringOf([[-0.004, 0.016], [0.004, 0.021], [0.0105, 0.012], [0.007, -0.004], [-0.001, -0.012], [-0.006, 0]], 0.0035);
  const inner = new Color(skin).multiplyScalar(0.86).getHex();
  return [tinted(lay(new SphereGeometry(1, 24, 16).scale(0.0046, 0.029, 0.0145)), inner), tinted(lay(new TubeGeometry(rim, 48, 0.0044, 10, true)), skin), tinted(lay(new TubeGeometry(fold, 32, 0.003, 8, true)), new Color(skin).multiplyScalar(0.92).getHex()), tinted(lay(new SphereGeometry(0.0075, 14, 10).scale(0.6, 1, 0.9).translate(side * 0.004, -0.0255, -0.004)), skin)];
}

const capLine = (yaw: number): number => lerp(CAP.front, CAP.back, (1 - Math.cos(yaw)) / 2);

function capCrown({ cap }: Paint): BufferGeometry {
  const cloth = new Color(cap);
  return patch({
    rows: 40, round: 120,
    at: (angle, share) => {
      const yaw = -angle;
      const line = shareOf(capLine(yaw));
      const place = skullAt(yaw, share * line);
      const rise = CAP.taller * (1 - share ** 3) * (0.75 + 0.35 * Math.cos(yaw));
      const tucked = share > 0.985 ? -0.006 : 0;
      return place.addScaledVector(outFrom(place), CAP.above + tucked).add(new Vector3(0, rise, 0));
    },
    dye: (angle, share) => {
      const fromSeam = Math.abs((((angle / Math.PI) * 3 + 0.5) % 1) - 0.5);
      return cloth.clone().multiplyScalar(1 - 0.45 * bump(fromSeam, 0, 0.022) - 0.35 * bump(share, 0.93, 0.008));
    },
  });
}

function brim({ brim: color }: Paint): readonly BufferGeometry[] {
  const [top, under] = [new Color(color), new Color(color).multiplyScalar(0.55)];
  const at = (drop: number) => (aside: number, share: number): Vector3 => {
    const yaw = aside * BRIM.half;
    const root = skullAtHeight(yaw, capLine(yaw) + 0.003, CAP.above - 0.002);
    const reach = BRIM.long * Math.max(0, 1 - Math.abs(aside) ** 2.6) ** 0.62 * share;
    return root.add(new Vector3(aside * 0.012 * share, -BRIM.droops * aside ** 2 * smoothstep(share, 0, 1) - BRIM.falls * share - drop, -reach));
  };
  const stitched = (share: number): number => 1 - 0.18 * Math.max(...[0.35, 0.55, 0.75, 0.95].map((row) => bump(share, row, 0.012)));
  return [strip({ rows: 24, across: 40, faces: "up", at: at(0), dye: (_, share) => top.clone().multiplyScalar(stitched(share)) }), strip({ rows: 12, across: 40, faces: "down", at: at(BRIM.thick), dye: () => under })];
}

function shades({ shades: color }: Paint): readonly BufferGeometry[] {
  const lens = (side: number): BufferGeometry => patch({
    rows: 10, round: 72, dye: () => new Color(color),
    at: (angle, share) => {
      const round = (part: number): number => Math.sign(part) * Math.abs(part) ** 0.62;
      const [from, to] = [SHADES.bridge, SHADES.half];
      const yaw = side * lerp((from + to) / 2, side * -round(Math.cos(angle)) > 0 ? to : from, Math.abs(round(Math.cos(angle))) * share);
      const outer = smoothstep(Math.abs(yaw), 0.6, SHADES.half);
      const middle = (SHADES.up + SHADES.down) / 2 + 0.002 * outer;
      return skullAtFace(yaw, middle + round(Math.sin(angle)) * share * ((SHADES.up - SHADES.down) / 2) * (1 - 0.3 * outer), 0.0035 * (1 - share ** 4));
    },
  });
  const arm = (side: number): BufferGeometry => tinted(new TubeGeometry(new CatmullRomCurve3([skullAtFace(side * 1.08, 1.663, 0), new Vector3(side * 0.0815, 1.663, -0.045), new Vector3(side * 0.0815, 1.662, -0.012), new Vector3(side * 0.08, 1.65, 0.012)]), 20, 0.0021, 8), color);
  const over = tinted(new TubeGeometry(new CatmullRomCurve3([-0.24, -0.12, 0, 0.12, 0.24].map((yaw) => skullAtFace(yaw, 1.669, 0.001))), 16, 0.0023, 8), color);
  return [lens(-1), lens(1), arm(-1), arm(1), over];
}

function skullAtFace(yaw: number, y: number, bulge: number): Vector3 {
  const [, front, back, wide] = levelAt(shareOf(1.672));
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const off = SHADES.off + bulge;
  return new Vector3(Math.sin(yaw) * (wide + off), y, middle - Math.cos(yaw) * (deep + off + 0.002));
}

export function createHead(paint: Paint, wears: "own face" | "only cap and shades" = "own face"): Group {
  const settle = (part: BufferGeometry): BufferGeometry => {
    part.deleteAttribute("uv");
    return part.translate(0, -JOINT.head, 0);
  };
  const button = tinted(new SphereGeometry(0.0075, 16, 8).scale(1, 0.5, 1).translate(0, 1.7985, -0.02), paint.brim);
  const flesh = new Mesh(joined([headShape(paint), ...ear(-1, paint.skin), ...ear(1, paint.skin)].map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
  const cloth = new Mesh(joined([capCrown(paint), ...brim(paint), button].map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }));
  const glass = new Mesh(joined(shades(paint).map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.2 }));
  for (const part of [flesh, cloth, glass]) part.receiveShadow = true;
  const worn = [cloth, glass];
  if (wears !== "own face") for (const part of worn) part.position.z = GEAR_AHEAD;
  return new Group().add(...(wears === "own face" ? [flesh] : []), ...worn);
}
