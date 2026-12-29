import { BufferGeometry, CatmullRomCurve3, Color, MathUtils, TubeGeometry, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { SKULL } from "./skeleton";
import { patch, strip, tinted } from "./surface";

type Level = readonly [above: number, front: number, back: number, wide: number];

const { lerp, smoothstep, clamp } = MathUtils;
export const EYES = 1.669 + SKULL.up;
const SKULL_FRONT = Math.min(...SKULL.levels.map(([, front = 0]) => front));
const SKULL_BACK = Math.max(...SKULL.levels.map(([, , back = 0]) => back));
const SKULL_WIDE = Math.max(...SKULL.levels.map(([, , , wide = 0]) => wide));
const SKULL_TOP = Math.max(...SKULL.levels.map(([y = 0]) => y)) + SKULL.up;
const PADDING = { front: 0.052, back: 0.05, wide: 0.054, top: 0.038 } as const;
const [FRONT, BACK, WIDE, TOP] = [SKULL_FRONT - PADDING.front, SKULL_BACK + PADDING.back, SKULL_WIDE + PADDING.wide, SKULL_TOP + PADDING.top - EYES];
export const MIDDLE = (FRONT + BACK) / 2;
const HALF = (BACK - FRONT) / 2;
const RIM = { front: -0.146, back: -0.082 } as const;
const LEVELS: readonly Level[] = [
  ...[0, 0.03, 0.1, 0.22, 0.38, 0.56, 0.76].map((down): Level => {
    const round = Math.sqrt(1 - (1 - down) ** 2.1);
    return [TOP * (1 - down), MIDDLE + 0.006 * (1 - round) - HALF * round, MIDDLE + 0.006 * (1 - round) + HALF * round, WIDE * round];
  }),
  [0, FRONT, BACK, WIDE], [-0.04, FRONT - 0.002, BACK - 0.004, WIDE * 0.99], [-0.08, FRONT - 0.008, BACK - 0.014, WIDE * 0.95], [-0.115, FRONT - 0.01, BACK - 0.028, WIDE * 0.89], [-0.15, FRONT + 0.001, BACK - 0.042, WIDE * 0.81],
];
const COLLAR = { thick: 0.008, points: 72 } as const;
const CUSHION = { above: 0.012, inside: 0.012, rises: -0.05, behind: 0.02 } as const;
const LINING = 0x141416;

function levelAt(above: number): Level {
  const below = clamp(LEVELS.findIndex(([height]) => height <= above), 1, LEVELS.length - 1);
  const at = (index: number): Level => requirePresent(LEVELS[clamp(index, 0, LEVELS.length - 1)], "level of the helmet");
  const [before, high, low, after] = [at(below - 2), at(below - 1), at(below), at(below + 1)];
  const part = clamp((high[0] - above) / (high[0] - low[0]), 0, 1);
  const smooth = (one: 1 | 2 | 3): number => 0.5 * (2 * high[one] + (low[one] - before[one]) * part + (2 * before[one] - 5 * high[one] + 4 * low[one] - after[one]) * part ** 2 + (3 * high[one] - before[one] - 3 * low[one] + after[one]) * part ** 3);
  return above >= TOP * 0.97 ? shareOfTop(above) : [above, smooth(1), smooth(2), Math.max(0, smooth(3))];
}

function shareOfTop(above: number): Level {
  const round = Math.sqrt(Math.max(0, 1 - Math.min(1, above / TOP) ** 2.1));
  const middle = MIDDLE + 0.006 * (1 - round);
  return [above, middle - HALF * round, middle + HALF * round, WIDE * round];
}

export function shellAt(yaw: number, above: number, proud = 0): Vector3 {
  const [, front, back, wide] = levelAt(above);
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const [aside, ahead] = [Math.sin(yaw), -Math.cos(yaw)];
  const chin = smoothstep(-ahead, 0.35, 1) * smoothstep(-above, 0.03, 0.12);
  const place = new Vector3(aside * wide * (1 - 0.1 * chin), EYES + above, middle + ahead * deep);
  const out = new Vector3(aside / Math.max(wide, 0.02), (above / TOP) * 5, ahead / Math.max(deep, 0.02)).normalize();
  return place.addScaledVector(out, proud);
}

export const rimAt = (yaw: number): number => lerp(RIM.front, RIM.back, smoothstep((1 - Math.cos(yaw)) / 2, 0.2, 0.95));
const heightAt = (yaw: number, share: number): number => (share < 0.5 ? TOP * Math.cos(share * Math.PI) : lerp(0, rimAt(yaw), (share - 0.5) * 2));

export function overTheTop(aside: number, share: number, { from, to, proud }: Readonly<{ from: number; to: number; proud: number }>): Vector3 {
  const turn = lerp(-0.92, 1.88, share);
  const x = lerp(from, to, (aside + 1) / 2) * (1 - 0.25 * smoothstep(share, 0.5, 1));
  const above = TOP * Math.cos(turn);
  const [, front, back, wide] = levelAt(above);
  const reach = Math.sqrt(Math.max(0, 1 - (x / Math.max(wide, 0.03)) ** 2));
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const normal = new Vector3(0, Math.cos(turn), Math.sin(turn));
  return new Vector3(x, EYES + above - 0.5 * (x * x) / WIDE * Math.cos(turn), middle + Math.sign(turn) * deep * reach).addScaledVector(normal, proud * smoothstep(1 - Math.abs(aside), 0, 0.25) * smoothstep(Math.min(share, 1 - share), 0, 0.03) + 0.0012);
}

export function plate({ at, bevel, proud, color }: Readonly<{ at: (aside: number, share: number) => readonly [yaw: number, above: number]; bevel: number; proud: number; color: number }>, faces: "up" | "down"): BufferGeometry {
  const tint = new Color(color);
  return strip({
    rows: 24, across: 60, faces, dye: () => tint,
    at: (aside, share) => shellAt(...at(aside, share), 0.0008 + proud * smoothstep(Math.min((1 - Math.abs(aside)) * 2, Math.min(share, 1 - share) * 2), 0, bevel)),
  });
}

export function collar(color: number): BufferGeometry {
  const places = Array.from({ length: COLLAR.points }, (_, step) => { const yaw = (step / COLLAR.points) * Math.PI * 2; return shellAt(yaw, rimAt(yaw) + 0.002, -0.001); });
  return tinted(new TubeGeometry(new CatmullRomCurve3(places, true), COLLAR.points * 2, COLLAR.thick, 12, true), color);
}

export function shell(color: number): BufferGeometry {
  const [ground, dark] = [new Color(color), new Color(LINING)];
  return patch({
    rows: 96, round: 144,
    at: (angle, share) => {
      const yaw = -angle;
      if (share <= 0.94) return shellAt(yaw, heightAt(yaw, share / 0.94));
      const inwards = (share - 0.94) / 0.06;
      return shellAt(yaw, rimAt(yaw) + 0.028 * Math.max(0, inwards - 0.35), -0.03 * inwards ** 0.6);
    },
    dye: (_, share) => (share > 0.95 ? dark : ground),
  });
}

export function cushion(): BufferGeometry {
  const dark = new Color(LINING);
  const middle = new Vector3(0, EYES + CUSHION.rises, MIDDLE + CUSHION.behind);
  return patch({
    rows: 10, round: 72, dye: () => dark,
    at: (angle, share) => {
      const rim = shellAt(-angle, rimAt(-angle) + CUSHION.above, -CUSHION.inside);
      const up = Math.sin((share * Math.PI) / 2);
      return new Vector3(lerp(rim.x, middle.x, share), lerp(rim.y, middle.y, up), lerp(rim.z, middle.z, share));
    },
  });
}
