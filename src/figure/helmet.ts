import { CatmullRomCurve3, Color, CylinderGeometry, Group, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry, TubeGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { joined } from "./loft";
import { BEHIND, JOINT, SKULL } from "./skeleton";
import { patch, strip, tinted } from "./surface";

type Paint = Readonly<{ shell: number; visor: number; stripe: number }>;
type Level = readonly [above: number, front: number, back: number, wide: number];

const { lerp, smoothstep, clamp } = MathUtils;
const EYES = 1.669 + SKULL.up;
const SKULL_FRONT = Math.min(...SKULL.levels.map(([, front = 0]) => front));
const SKULL_BACK = Math.max(...SKULL.levels.map(([, , back = 0]) => back));
const SKULL_WIDE = Math.max(...SKULL.levels.map(([, , , wide = 0]) => wide));
const SKULL_TOP = Math.max(...SKULL.levels.map(([y = 0]) => y)) + SKULL.up;
const PADDING = { front: 0.052, back: 0.05, wide: 0.054, top: 0.038 } as const;
const [FRONT, BACK, WIDE, TOP] = [SKULL_FRONT - PADDING.front, SKULL_BACK + PADDING.back, SKULL_WIDE + PADDING.wide, SKULL_TOP + PADDING.top - EYES];
const MIDDLE = (FRONT + BACK) / 2;
const HALF = (BACK - FRONT) / 2;
const RIM = { front: -0.146, back: -0.082 } as const;
const LEVELS: readonly Level[] = [
  ...[0, 0.03, 0.1, 0.22, 0.38, 0.56, 0.76].map((down): Level => {
    const round = Math.sqrt(1 - (1 - down) ** 2.1);
    return [TOP * (1 - down), MIDDLE + 0.006 * (1 - round) - HALF * round, MIDDLE + 0.006 * (1 - round) + HALF * round, WIDE * round];
  }),
  [0, FRONT, BACK, WIDE], [-0.04, FRONT - 0.002, BACK - 0.004, WIDE * 0.99], [-0.08, FRONT - 0.008, BACK - 0.014, WIDE * 0.95], [-0.115, FRONT - 0.01, BACK - 0.028, WIDE * 0.89], [-0.15, FRONT + 0.001, BACK - 0.042, WIDE * 0.81],
];
const SIGHT = { half: 1.2, up: 0.066, down: -0.112, tapers: 0.3, proud: 0.007, rubber: 0.008 } as const;
const STRIPES = [{ from: -0.017, to: 0.017, dye: "stripe" }, { from: 0.021, to: 0.026, dye: "edge" }, { from: -0.026, to: -0.021, dye: "edge" }] as const;
const CAGE = { half: 1.3, thick: 0.0052, stands: 0.03, rows: [-0.036, -0.078, -0.12], posts: [-0.3, 0.3] } as const;
const EAR = { yaw: 1.72, up: -0.012, radius: 0.027, ring: 0.0045, hole: 0.013 } as const;
const COLLAR = { thick: 0.0085, points: 72 } as const;
const METAL = 0xa9acb2;
const WHITE = 0xd8d8d4;
const CUSHION = { above: 0.012, inside: 0.012, rises: -0.05, behind: 0.02 } as const;
const RUBBER = 0x0b0b0d;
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

function shellAt(yaw: number, above: number, proud = 0): Vector3 {
  const [, front, back, wide] = levelAt(above);
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const [aside, ahead] = [Math.sin(yaw), -Math.cos(yaw)];
  const chin = smoothstep(-ahead, 0.35, 1) * smoothstep(-above, 0.03, 0.12);
  const place = new Vector3(aside * wide * (1 - 0.1 * chin), EYES + above, middle + ahead * deep);
  const out = new Vector3(aside / Math.max(wide, 0.02), (above / TOP) * 5, ahead / Math.max(deep, 0.02)).normalize();
  return place.addScaledVector(out, proud);
}

const rimAt = (yaw: number): number => lerp(RIM.front, RIM.back, smoothstep((1 - Math.cos(yaw)) / 2, 0.2, 0.95));
const heightAt = (yaw: number, share: number): number => (share < 0.5 ? TOP * Math.cos(share * Math.PI) : lerp(0, rimAt(yaw), (share - 0.5) * 2));

function sightHeight(yaw: number, up: number): number {
  const slims = 1 - SIGHT.tapers * smoothstep(Math.abs(yaw) / SIGHT.half, 0.45, 1) ** 1.6;
  return up > 0 ? SIGHT.up * slims * up : -SIGHT.down * slims * up;
}
const roundedUp = (along: number): number => (1 - Math.abs(along) ** 9) ** (1 / 3);

function sight(color: number, { grows, proud }: Readonly<{ grows: number; proud: number }>): BufferGeometry {
  const tint = new Color(color);
  return strip({
    rows: 26, across: 90, faces: "up", dye: () => tint,
    at: (aside, share) => {
      const yaw = aside * (SIGHT.half + grows * 6);
      const up = (1 - share * 2) * roundedUp(aside);
      return shellAt(yaw, sightHeight(clamp(yaw, -SIGHT.half, SIGHT.half), up) + Math.sign(up) * grows * Math.min(1, Math.abs(up) * 3), proud * smoothstep(1 - Math.max(Math.abs(aside) ** 6, Math.abs(1 - share * 2) ** 6), 0, 0.12));
    },
  });
}

function overTheTop(aside: number, share: number, { from, to }: Readonly<{ from: number; to: number }>): Vector3 {
  const turn = lerp(-0.92, 1.88, share);
  const x = lerp(from, to, (aside + 1) / 2) * (1 - 0.25 * smoothstep(share, 0.5, 1));
  const above = TOP * Math.cos(turn);
  const [, front, back, wide] = levelAt(above);
  const reach = Math.sqrt(Math.max(0, 1 - (x / Math.max(wide, 0.03)) ** 2));
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const normal = new Vector3(0, Math.cos(turn), Math.sin(turn));
  return new Vector3(x, EYES + above - 0.5 * (x * x) / WIDE * Math.cos(turn), middle + Math.sign(turn) * deep * reach).addScaledVector(normal, 0.003);
}

function cageAt(yaw: number, above: number): Vector3 {
  const out = smoothstep(CAGE.half - Math.abs(yaw), 0, 0.5);
  return shellAt(yaw, above, 0.002 + CAGE.stands * out);
}

const bar = (places: readonly Vector3[], color: number): BufferGeometry => tinted(new TubeGeometry(new CatmullRomCurve3([...places]), places.length * 3, CAGE.thick, 10), color);

function cage(color: number): readonly BufferGeometry[] {
  const [top = 0, , bottom = 0] = CAGE.rows;
  const across = CAGE.rows.map((above, row) => bar(Array.from({ length: 25 }, (_, step) => {
    const yaw = lerp(-CAGE.half, CAGE.half, step / 24);
    return cageAt(yaw, lerp(above, EAR.up - 0.018 * (row + 1), smoothstep(Math.abs(yaw), 0.75, CAGE.half)));
  }), color));
  const upright = (yaw: number, to: number): BufferGeometry => bar(Array.from({ length: 9 }, (_, step) => cageAt(yaw, lerp(bottom, to, step / 8))), color);
  return [...across, ...CAGE.posts.map((yaw) => upright(yaw, top))];
}

function clips(): readonly BufferGeometry[] {
  return [-1, 1].map((side) => tinted(new TubeGeometry(new CatmullRomCurve3([-0.018, -0.045, -0.078].map((above) => shellAt(side * (CAGE.half - 0.02), above, 0.002))), 12, CAGE.thick * 1.9, 12), RUBBER));
}

function ears({ ring, hole }: Readonly<{ ring: number; hole: number }>): readonly BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const at = shellAt(side * EAR.yaw, EAR.up, 0.001);
    const placed = (part: BufferGeometry, color: number): BufferGeometry => tinted(part, color).rotateY(side * (Math.PI - EAR.yaw)).translate(at.x, at.y, at.z);
    const disc = (radius: number, thick: number): BufferGeometry => new CylinderGeometry(radius * 0.94, radius, thick, 36).rotateX(Math.PI / 2);
    return [placed(disc(EAR.radius, 0.012), hole), placed(new TorusGeometry(EAR.radius, EAR.ring, 10, 40), ring), placed(new TorusGeometry(EAR.hole, EAR.ring * 0.6, 8, 28).translate(0, 0, 0.006), ring)];
  });
}

function collar(color: number): BufferGeometry {
  const places = Array.from({ length: COLLAR.points }, (_, step) => { const yaw = (step / COLLAR.points) * Math.PI * 2; return shellAt(yaw, rimAt(yaw) + 0.002, -0.001); });
  return tinted(new TubeGeometry(new CatmullRomCurve3(places, true), COLLAR.points * 2, COLLAR.thick, 12, true), color);
}

function shell(color: number): BufferGeometry {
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

function cushion(): BufferGeometry {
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

export function createHelmet({ shell: color, visor, stripe }: Paint): Group {
  const settle = (part: BufferGeometry): BufferGeometry => {
    part.deleteAttribute("uv");
    return part.translate(0, -JOINT.head, -BEHIND.head);
  };
  const stripes = STRIPES.map((range) => strip({ rows: 90, across: 5, faces: "down", dye: () => new Color(range.dye === "stripe" ? stripe : WHITE), at: (aside, share) => overTheTop(aside, share, range) }));
  const body = new Mesh(joined([shell(color), cushion(), ...stripes].map(settle)), new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }));
  const trim = new Mesh(joined([sight(RUBBER, { grows: SIGHT.rubber, proud: 0.0022 })].map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  const glass = new Mesh(joined([sight(visor, { grows: 0, proud: SIGHT.proud + 0.002 })].map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 1, envMapIntensity: 1.3 }));
  const metal = new Mesh(joined([...cage(METAL), ...clips(), collar(METAL), ...ears({ ring: METAL, hole: RUBBER })].map(settle)), new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 }));
  const parts = [body, trim, glass, metal];
  for (const part of parts) part.receiveShadow = true;
  return new Group().add(...parts);
}
