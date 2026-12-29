import { CatmullRomCurve3, Color, Group, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, TubeGeometry, Vector3 } from "three";
import type { BufferGeometry, Material } from "three";
import { blade } from "./helmetBlade";
import { collar, cushion, EYES, MIDDLE, overTheTop, plate, rimAt, shell, shellAt } from "./helmetShell";
import type { Glass, HelmetStyle, LightLine } from "./helmetStyle";
import { joined } from "./loft";
import { BEHIND, JOINT } from "./skeleton";
import { strip, tinted } from "./surface";

const { lerp, smoothstep } = MathUtils;
type Pane = Readonly<{ half: number; top: number; bottom: number; ends: number; corner: number; beak: number }>;
type Bend = Readonly<Pick<HelmetStyle, "tail" | "jaw">>;

const PANES: Readonly<Record<Glass, Pane>> = {
  full: { half: 1.5, top: 0.084, bottom: -0.1, ends: 0.018, corner: 2.6, beak: 0 },
  beak: { half: 1.55, top: 0.07, bottom: -0.034, ends: 0.03, corner: 2.2, beak: 0.07 },
  band: { half: 1.75, top: 0.056, bottom: -0.03, ends: 0.02, corner: 4, beak: 0 },
};
const BEAK_WIDE = 0.42;
const GLASS = { proud: 0.007, seam: 0.0035, seamProud: 0.0012, rows: 36, across: 120 } as const;
const TUBE = { thick: 0.0016, points: 160 } as const;
const EDGE = { grows: 0.004, proud: 0.003 } as const;
const HALO = { brow: 0.102, nape: 0.03, proud: 0.0035 } as const;
const SPINE = { half: 0.0028, proud: 0.0022, from: 0.06, to: 0.95 } as const;
const FIN = { half: 0.0034, high: 0.026, from: 0.42, to: 0.97, apart: 0.05 } as const;
const VENT = { from: 0.62, to: 1.02, top: -0.074, step: 0.0145, high: 0.0062, slants: 0.03, proud: 0.0016 } as const;
const BARS = { heights: [-0.052, -0.088, -0.122], half: 1.36, mount: -0.03, mountStep: 0.022, stands: 0.03, dips: 0.01, tall: 0.0105, thick: 0.008, steps: 60 } as const;
const POSTS = { low: 0.2, high: 0.3, tall: 0.0095, thick: 0.007, steps: 8 } as const;
const STRIPES = [[], [{ from: -0.017, to: 0.017 }], [{ from: -0.011, to: 0.011 }, { from: -0.026, to: -0.018 }, { from: 0.018, to: 0.026 }]] as const;
const STRIPE_PROUD = 0.0012;
const SIDE = { from: 1.75, to: 2.75, top: 0.07, bottom: -0.05, slants: 0.22, proud: 0.0022, bevel: 0.08 } as const;
const TAIL = { long: 0.06, lifts: 0.014, narrows: 0.14, from: 0.02, whole: 0.15, above: 0.035, high: 0.07 } as const;
const JAW = { long: 0.02, narrows: 0.24, from: 0.02, whole: 0.14, below: 0.02, deepest: 0.11 } as const;
const SEAM = 0x08080a;
const PANEL = 0x0e0f12;

function paneHeight({ half, top, bottom, ends, corner, beak }: Pane, yaw: number, share: number): number {
  const out = Math.min(1, Math.abs(yaw) / half);
  const closes = out ** corner;
  const low = lerp(bottom, ends, closes) - beak * (1 - smoothstep(Math.abs(yaw), 0, BEAK_WIDE)) ** 1.3;
  return lerp(lerp(top, ends, closes), low, share);
}

function pane(style: Pane, { color, grows, proud }: Readonly<{ color: number; grows: number; proud: number }>): BufferGeometry {
  const tint = new Color(color);
  return strip({
    rows: GLASS.rows, across: GLASS.across, faces: "up", dye: () => tint,
    at: (aside, share) => {
      const yaw = aside * style.half;
      const rounded = smoothstep(Math.min(share, 1 - share) * 2, 0, 0.16) * smoothstep(1 - Math.abs(aside), 0, 0.08);
      return shellAt(yaw * (1 + grows * 4), paneHeight(style, yaw, share) + (0.5 - share) * 2 * grows, 0.0006 + proud * rounded);
    },
  });
}

const lightTube = (places: readonly Vector3[], color: number): BufferGeometry => tinted(new TubeGeometry(new CatmullRomCurve3([...places], true), TUBE.points * 2, TUBE.thick, 6, true), color);
const around = (at: (share: number) => Vector3): readonly Vector3[] => Array.from({ length: TUBE.points }, (_, step) => at(step / TUBE.points));

function edgeLine(style: Pane, color: number): BufferGeometry {
  return lightTube(around((share) => {
    const isAbove = share < 0.5;
    const aside = isAbove ? share * 4 - 1 : 3 - share * 4;
    return shellAt(aside * (style.half + EDGE.grows * 4), paneHeight(style, aside * style.half, isAbove ? 0 : 1) + (isAbove ? 1 : -1) * EDGE.grows * (1 - Math.abs(aside) ** 12), EDGE.proud);
  }), color);
}

function haloLine(color: number): BufferGeometry {
  return lightTube(around((share) => {
    const yaw = share * Math.PI * 2;
    return shellAt(yaw, lerp(HALO.brow, HALO.nape, smoothstep((1 - Math.cos(yaw)) / 2, 0, 1)), HALO.proud);
  }), color);
}

function spineLine(color: number): BufferGeometry {
  const tint = new Color(color);
  return strip({ rows: 90, across: 6, faces: "down", dye: () => tint, at: (aside, share) => { const half = SPINE.half * smoothstep(Math.min(share, 1 - share), 0, 0.3); return overTheTop(aside, lerp(SPINE.from, SPINE.to, share), { from: -half, to: half, proud: SPINE.proud }); } });
}

const LINES: Readonly<Record<LightLine, (style: HelmetStyle) => BufferGeometry>> = {
  edge: ({ glass, light }) => edgeLine(PANES[glass], light),
  halo: ({ light }) => haloLine(light),
  spine: ({ light }) => spineLine(light),
};

function finAt(middle: number): BufferGeometry {
  const tint = new Color(PANEL);
  return strip({
    rows: 60, across: 12, faces: "down", dye: () => tint,
    at: (aside, share) => {
      const rises = FIN.high * smoothstep(share, 0, 0.75) * (1 - smoothstep(share, 0.86, 1)) * (1 - Math.abs(aside) ** 6);
      const along = lerp(FIN.from, FIN.to, share);
      const root = overTheTop(0, along, { from: middle, to: middle, proud: 0 });
      const out = overTheTop(0, along, { from: middle, to: middle, proud: 1 }).sub(root).normalize();
      return root.add(new Vector3(aside * FIN.half * (1 - 0.5 * share), 0, 0)).addScaledVector(out, rises - 0.001);
    },
  });
}

const FIN_PLACES: readonly (readonly number[])[] = [[], [0], [-FIN.apart, FIN.apart]];

function vents(count: number): readonly BufferGeometry[] {
  const dark = new Color(SEAM);
  return Array.from({ length: count }, (_, row) => [-1, 1].map((side) => strip({
    rows: 6, across: 20, faces: "up", dye: () => dark,
    at: (aside, share) => {
      const along = (aside * side + 1) / 2;
      const ends = Math.sqrt(1 - Math.abs(aside) ** 6);
      return shellAt(side * lerp(VENT.from + row * 0.05, VENT.to, along), VENT.top - row * VENT.step + VENT.slants * along + (0.5 - share) * VENT.high * ends, VENT.proud);
    },
  }))).flat();
}

const barAt = (yaw: number, row: number): Vector3 => {
  const height = lerp(BARS.heights[row] ?? BARS.mount, BARS.mount - row * BARS.mountStep, smoothstep(Math.abs(yaw), 0.5, BARS.half)) - BARS.dips * (1 - smoothstep(Math.abs(yaw), 0, 0.6));
  return shellAt(yaw, height, 0.004 + BARS.stands * smoothstep(BARS.half - Math.abs(yaw), 0, 0.5));
};

function faceBars(count: number, color: number): readonly BufferGeometry[] {
  const rows = Array.from({ length: count }, (_, row) => blade(Array.from({ length: BARS.steps + 1 }, (__, step) => barAt(lerp(-BARS.half, BARS.half, step / BARS.steps), row)), { tall: BARS.tall, thick: BARS.thick, color }));
  const posts = count < 2 ? [] : [-1, 1].map((side) => blade(Array.from({ length: POSTS.steps + 1 }, (_, step) => {
    const down = step / POSTS.steps;
    return barAt(side * lerp(POSTS.high, POSTS.low, down), 0).lerp(barAt(side * lerp(POSTS.high, POSTS.low, down), count - 1), down);
  }), { tall: POSTS.tall, thick: POSTS.thick, color }));
  return [...rows, ...posts];
}

function stripes(count: number, color: number): readonly BufferGeometry[] {
  const tint = new Color(color);
  return (STRIPES[count] ?? []).map((range) => strip({ rows: 90, across: 8, faces: "down", dye: () => tint, at: (aside, share) => overTheTop(aside, share, { ...range, proud: STRIPE_PROUD }) }));
}

const sidePlates = (): readonly BufferGeometry[] => [-1, 1].map((side) => plate({
  bevel: SIDE.bevel, proud: SIDE.proud, color: PANEL,
  at: (aside, share) => {
    const back = (aside * side + 1) / 2;
    return [side * (lerp(SIDE.from, SIDE.to, back) + SIDE.slants * (0.5 - share)), lerp(SIDE.top - 0.03 * back, SIDE.bottom + 0.05 * back, share)];
  },
}, "up"));

export function bent({ x, y, z }: Vector3, { tail, jaw }: Bend): Vector3 {
  const [above, behind] = [y - EYES, z - MIDDLE];
  const inTail = tail * smoothstep(behind, TAIL.from, TAIL.whole) * Math.exp(-(((above - TAIL.above) / TAIL.high) ** 2));
  const inJaw = jaw * smoothstep(-behind, JAW.from, JAW.whole) * smoothstep(-above, JAW.below, JAW.deepest);
  return new Vector3(x * (1 - TAIL.narrows * inTail) * (1 - JAW.narrows * inJaw), y + TAIL.lifts * inTail, z + TAIL.long * inTail - JAW.long * inJaw);
}

function bend(part: BufferGeometry, style: Bend): BufferGeometry {
  const spots = part.getAttribute("position");
  const place = new Vector3();
  for (let index = 0; index < spots.count; index++) spots.setXYZ(index, ...bent(place.fromBufferAttribute(spots, index), style).toArray());
  part.computeVertexNormals();
  return part;
}

export function createFutureHelmet(style: HelmetStyle): Group {
  const opening = PANES[style.glass];
  const settle = (part: BufferGeometry): BufferGeometry => {
    const placed = bend(part, style);
    placed.deleteAttribute("uv");
    return (placed.index === null ? placed : placed.toNonIndexed()).translate(0, -JOINT.head, -BEHIND.head);
  };
  const of = (name: string, parts: readonly BufferGeometry[], material: Material): readonly Mesh[] => (parts.length === 0 ? [] : [Object.assign(new Mesh(joined(parts.map(settle)), material), { name, receiveShadow: true })]);
  const meshes = [
    of("shell", [shell(style.shell), cushion()], new MeshPhysicalMaterial({ vertexColors: true, roughness: lerp(0.62, 0.22, style.gloss), clearcoat: style.gloss, clearcoatRoughness: 0.06 })),
    of("panels", [...sidePlates(), ...(FIN_PLACES[Math.round(style.fins)] ?? []).map(finAt)], new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04 })),
    of("seams", [pane(opening, { color: SEAM, grows: GLASS.seam, proud: GLASS.seamProud }), ...vents(Math.round(style.vents))], new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })),
    of("glass", [pane(opening, { color: style.mirror, grows: 0, proud: GLASS.proud })], new MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 1, envMapIntensity: 1.2 })),
    of("stripes", stripes(Math.round(style.stripes), style.accent), new MeshPhysicalMaterial({ vertexColors: true, roughness: lerp(0.55, 0.25, style.gloss), clearcoat: style.gloss })),
    of("metal", [collar(style.metal), ...faceBars(Math.round(style.bars), style.metal)], new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.8 })),
    of("lights", style.lights.map((line) => LINES[line](style)), new MeshStandardMaterial({ color: 0x000000, emissive: style.light, emissiveIntensity: style.glow })),
  ].flat();
  return new Group().add(...meshes);
}
