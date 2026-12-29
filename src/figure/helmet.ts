import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Shape, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import type { Material } from "three";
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
const CREST = [{ from: -0.026, to: 0.026, proud: 0.0045, dye: "plate" }, { from: -0.013, to: 0.013, proud: 0.0085, dye: "stripe" }] as const;
const CREST_LIGHT = { from: -0.0022, to: 0.0022, proud: 0.0105 } as const;
const GUARD = { half: 1.3, stands: 0.03, dips: 0.012, above: -0.034, tall: 0.0095, thick: 0.0075, posts: [0.24, 0.4] } as const;
const CHIN = { half: 1.36, top: -0.07, dips: 0.016, proud: 0.021, bevel: 0.2 } as const;
const SLITS = { from: 0.3, to: 0.62, above: -0.112, high: 0.0035 } as const;
const SIDE_PLATE = { from: 1.42, to: 2.78, top: 0.074, bottom: -0.066, proud: 0.0055, bevel: 0.14 } as const;
const BROW = { half: 0.98, bottom: 0.079, top: 0.104, proud: 0.0085, bevel: 0.16 } as const;
const EAR = { yaw: 1.74, up: -0.004, radius: 0.033, ring: 0.0026, deep: 0.017 } as const;
const ANTENNA = { long: 0.075, wide: 0.011, thick: 0.0032 } as const;
const COLLAR = { thick: 0.008, points: 72 } as const;
const OUTLINE = { points: 160, thick: 0.0017, grows: 0.0035, proud: 0.0085 } as const;
const PLATE = 0x4a4e57;
const METAL = 0x767b85;
const LIGHT = 0xffb224;
const GLOWS = 1.7;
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

function overTheTop(aside: number, share: number, { from, to, proud }: Readonly<{ from: number; to: number; proud: number }>): Vector3 {
  const turn = lerp(-0.92, 1.88, share);
  const x = lerp(from, to, (aside + 1) / 2) * (1 - 0.25 * smoothstep(share, 0.5, 1));
  const above = TOP * Math.cos(turn);
  const [, front, back, wide] = levelAt(above);
  const reach = Math.sqrt(Math.max(0, 1 - (x / Math.max(wide, 0.03)) ** 2));
  const [middle, deep] = [(front + back) / 2, (back - front) / 2];
  const normal = new Vector3(0, Math.cos(turn), Math.sin(turn));
  return new Vector3(x, EYES + above - 0.5 * (x * x) / WIDE * Math.cos(turn), middle + Math.sign(turn) * deep * reach).addScaledVector(normal, proud * smoothstep(1 - Math.abs(aside), 0, 0.25) * smoothstep(Math.min(share, 1 - share), 0, 0.03) + 0.0012);
}

const guardAt = (yaw: number, above: number): Vector3 => shellAt(yaw, above, 0.003 + GUARD.stands * smoothstep(GUARD.half - Math.abs(yaw), 0, 0.55));

type Blade = Readonly<{ tall: number; thick: number; color: number }>;

function blade(places: readonly Vector3[], { tall, thick, color }: Blade): BufferGeometry {
  const corners = [[-0.5, -0.32], [-0.5, 0.32], [-0.2, 0.5], [0.5, 0.22], [0.5, -0.22], [-0.2, -0.5]] as const;
  const outline = new Shape(corners.map(([out, up]) => new Vector2(out * thick, up * tall)));
  const rings = places.map((place, index) => {
    const ahead = requirePresent(places[Math.min(places.length - 1, index + 1)], "next").clone().sub(requirePresent(places[Math.max(0, index - 1)], "last")).normalize();
    const out = new Vector3(place.x, 0, place.z - MIDDLE).addScaledVector(ahead, -new Vector3(place.x, 0, place.z - MIDDLE).dot(ahead)).normalize();
    const up = ahead.clone().cross(out).normalize();
    if (up.y < 0) up.negate();
    return outline.getPoints().slice(0, corners.length).map(({ x, y }) => place.clone().addScaledVector(out, x).addScaledVector(up, y));
  });
  const at = (ring: number, corner: number): Vector3 => requirePresent(rings[ring]?.[corner % corners.length], "corner of a blade");
  const walls = rings.slice(1).flatMap((_, ring) => corners.flatMap((__, corner) => [at(ring, corner), at(ring + 1, corner), at(ring, corner + 1), at(ring, corner + 1), at(ring + 1, corner), at(ring + 1, corner + 1)]));
  const caps = [0, rings.length - 1].flatMap((ring) => corners.slice(2).flatMap((_, corner) => [at(ring, 0), at(ring, corner + 1), at(ring, corner + 2)]));
  const shape = new BufferGeometry().setFromPoints([...walls, ...caps]);
  shape.computeVertexNormals();
  const [spots, normals] = [shape.getAttribute("position"), shape.getAttribute("normal")];
  const middle = new Vector3();
  const flipped = [...walls, ...caps].flatMap((_, corner, all) => {
    if (corner % 3 > 0) return [];
    const three = [all[corner], all[corner + 1], all[corner + 2]] as [Vector3, Vector3, Vector3];
    middle.copy(three[0]).add(three[1]).add(three[2]).divideScalar(3);
    const nearest = places.reduce((best, place) => (place.distanceToSquared(middle) < best.distanceToSquared(middle) ? place : best));
    return new Vector3().fromBufferAttribute(normals, corner).dot(middle.sub(nearest)) < 0 ? [three[0], three[2], three[1]] : three;
  });
  spots.array.set(flipped.flatMap((place) => place.toArray()));
  shape.computeVertexNormals();
  return tinted(shape, color);
}

function guard(): readonly BufferGeometry[] {
  const row = blade(Array.from({ length: 61 }, (_, step) => {
    const yaw = lerp(-GUARD.half, GUARD.half, step / 60);
    return guardAt(yaw, lerp(GUARD.above, EAR.up - 0.004, smoothstep(Math.abs(yaw), 0.7, GUARD.half)) - GUARD.dips * (1 - smoothstep(Math.abs(yaw), 0, 0.7)));
  }), { tall: GUARD.tall, thick: GUARD.thick, color: METAL });
  const [low, high] = GUARD.posts;
  const posts = [-1, 1].map((side) => blade(Array.from({ length: 7 }, (_, step) => guardAt(side * lerp(low, high, step / 6), lerp(CHIN.top - 0.012, GUARD.above - 0.004, step / 6))), { tall: 0.009, thick: 0.0065, color: METAL }));
  return [row, ...posts];
}

const chinTop = (yaw: number): number => CHIN.top - CHIN.dips * (1 - smoothstep(Math.abs(yaw), 0, 0.55)) + 0.052 * smoothstep(Math.abs(yaw), 0.75, CHIN.half);

function slits(): readonly BufferGeometry[] {
  return [-1, 1].map((side) => strip({
    rows: 4, across: 20, faces: "up", dye: () => new Color(LIGHT),
    at: (aside, share) => { const yaw = side * lerp(SLITS.from, SLITS.to, (aside * side + 1) / 2); return shellAt(yaw, SLITS.above + 0.02 * (Math.abs(yaw) - SLITS.from) + (0.5 - share) * SLITS.high, CHIN.proud + 0.0016); },
  }));
}

function plate({ at, bevel, proud, color }: Readonly<{ at: (aside: number, share: number) => readonly [yaw: number, above: number]; bevel: number; proud: number; color: number }>, faces: "up" | "down"): BufferGeometry {
  const tint = new Color(color);
  return strip({
    rows: 24, across: 60, faces, dye: () => tint,
    at: (aside, share) => shellAt(...at(aside, share), 0.0008 + proud * smoothstep(Math.min((1 - Math.abs(aside)) * 2, Math.min(share, 1 - share) * 2), 0, bevel)),
  });
}

function plates(): readonly BufferGeometry[] {
  const sides = [-1, 1].map((side) => plate({
    bevel: SIDE_PLATE.bevel, proud: SIDE_PLATE.proud, color: PLATE,
    at: (aside, share) => {
      const back = (aside * side + 1) / 2;
      return [side * (lerp(SIDE_PLATE.from, SIDE_PLATE.to, back) + 0.16 * (0.5 - share)), lerp(SIDE_PLATE.top - 0.012 * back, SIDE_PLATE.bottom + 0.05 * back, share)];
    },
  }, "up"));
  const brow = plate({ bevel: BROW.bevel, proud: BROW.proud, color: PLATE, at: (aside, share) => [aside * BROW.half, lerp(BROW.top, BROW.bottom, share) - 0.02 * smoothstep(Math.abs(aside), 0.45, 1)] }, "up");
  const chin = plate({ bevel: CHIN.bevel, proud: CHIN.proud, color: PLATE, at: (aside, share) => { const yaw = aside * CHIN.half; return [yaw, lerp(chinTop(yaw), rimAt(yaw) + 0.008, share)]; } }, "up");
  return [...sides, brow, chin];
}

function pods(): Readonly<{ solid: readonly BufferGeometry[]; lit: readonly BufferGeometry[] }> {
  const placed = (part: BufferGeometry, { side, color }: Readonly<{ side: number; color: number }>): BufferGeometry => {
    const at = shellAt(side * EAR.yaw, EAR.up, 0.004);
    return tinted(part.index === null ? part : part.toNonIndexed(), color).rotateY(side * (Math.PI - EAR.yaw)).translate(at.x, at.y, at.z);
  };
  const hexagon = (radius: number, deep: number, ahead: number): BufferGeometry => {
    const shape = new CylinderGeometry(radius * 0.82, radius, deep, 6).toNonIndexed().rotateX(Math.PI / 2).translate(0, 0, ahead);
    shape.computeVertexNormals();
    return shape;
  };
  const mast = new CylinderGeometry(ANTENNA.wide * 0.35, ANTENNA.wide, ANTENNA.long, 4).toNonIndexed().scale(1, 1, ANTENNA.thick / ANTENNA.wide).translate(0, ANTENNA.long / 2 + 0.02, 0.006);
  mast.computeVertexNormals();
  return {
    solid: [...[-1, 1].flatMap((side) => [placed(hexagon(EAR.radius, EAR.deep, 0), { side, color: METAL }), placed(hexagon(EAR.radius * 0.5, 0.008, EAR.deep / 2), { side, color: RUBBER })]), placed(mast.rotateZ(0.42), { side: 1, color: METAL })],
    lit: [-1, 1].map((side) => placed(new TorusGeometry(EAR.radius * 0.6, EAR.ring, 8, 6).rotateZ(Math.PI / 6).translate(0, 0, EAR.deep / 2 + 0.0005), { side, color: LIGHT })),
  };
}

function visorLine(): BufferGeometry {
  const places = Array.from({ length: OUTLINE.points }, (_, step) => {
    const turn = (step / OUTLINE.points) * Math.PI * 2;
    const round = (value: number): number => Math.sign(value) * Math.abs(value) ** 0.35;
    const [aside, up] = [round(Math.cos(turn)), round(Math.sin(turn))];
    const yaw = aside * (SIGHT.half + OUTLINE.grows * 4);
    return shellAt(yaw, sightHeight(clamp(yaw, -SIGHT.half, SIGHT.half), up) + up * OUTLINE.grows, OUTLINE.proud * 0.45);
  });
  return tinted(new TubeGeometry(new CatmullRomCurve3(places, true), OUTLINE.points * 2, OUTLINE.thick, 6, true), LIGHT);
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
  const crest = CREST.map((range) => strip({ rows: 90, across: 10, faces: "down", dye: () => new Color(range.dye === "stripe" ? stripe : PLATE), at: (aside, share) => overTheTop(aside, share, range) }));
  const crestLight = strip({ rows: 90, across: 4, faces: "down", dye: () => new Color(LIGHT), at: (aside, share) => overTheTop(aside, lerp(0.04, 0.96, share), CREST_LIGHT) });
  const { solid, lit } = pods();
  const of = (kind: BufferGeometry[], material: Material): Mesh => new Mesh(joined(kind.map((part) => settle(part.index === null ? part : part.toNonIndexed()))), material);
  const meshes = [
    of([shell(color), cushion()], new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 })),
    of([...plates(), ...crest, sight(RUBBER, { grows: SIGHT.rubber, proud: 0.0022 })], new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 })),
    of([sight(visor, { grows: 0, proud: SIGHT.proud + 0.002 })], new MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 1, envMapIntensity: 1.3 })),
    of([...guard(), ...solid, collar(METAL)], new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.85 })),
    of([crestLight, visorLine(), ...lit, ...slits()], new MeshStandardMaterial({ color: 0x000000, emissive: LIGHT, emissiveIntensity: GLOWS })),
  ];
  for (const part of meshes) part.receiveShadow = true;
  return new Group().add(...meshes);
}
