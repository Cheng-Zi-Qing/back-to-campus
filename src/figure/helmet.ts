import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { joined } from "./loft";
import { JOINT } from "./skeleton";
import { patch, tinted } from "./surface";

type Paint = Readonly<{ helmet: number; visor: number; stripe: number; rib: number }>;

const MIDDLE = new Vector3(0, 1.643 - JOINT.head, 0.002);
const REACH = new Vector3(0.117, 0.131, 0.143);
const JAW = 0.1;
const RIM = 1.02;
const VISOR = { wide: 1.12, high: 0.4, down: -0.03, square: 0.62, bulge: 0.035 } as const;
const STRIPE = { half: 0.017, from: 0.62, to: 3.35, above: 1.012 } as const;
const { smoothstep } = MathUtils;

function onShell(yaw: number, pitch: number, scale = 1): Vector3 {
  const chin = 0.024 * Math.exp(-(((pitch + 0.62) / 0.3) ** 2)) * Math.max(0, Math.cos(yaw)) ** 2;
  const nape = 0.012 * Math.exp(-(((pitch + 0.75) / 0.3) ** 2)) * Math.max(0, -Math.cos(yaw)) ** 2;
  const out = new Vector3(Math.sin(yaw) * Math.cos(pitch) * REACH.x * (1 - JAW * smoothstep(-pitch, 0.1, 1)), Math.sin(pitch) * REACH.y, -Math.cos(yaw) * Math.cos(pitch) * REACH.z).multiplyScalar(scale);
  return out.add(new Vector3(0, 0, nape - chin)).add(MIDDLE);
}

function visorPane(grow: number, { scale, bulge, color }: Readonly<{ scale: number; bulge: number; color: number }>): BufferGeometry {
  const rounded = (part: number): number => Math.sign(part) * Math.abs(part) ** VISOR.square;
  return patch({
    rows: 14, round: 192, dye: () => new Color(color),
    at: (angle, share) => {
      const yaw = -rounded(Math.cos(angle)) * (VISOR.wide + grow) * share;
      const pitch = VISOR.down + rounded(Math.sin(angle)) * (VISOR.high + grow) * share * (1 - 0.16 * (yaw / VISOR.wide) ** 2);
      return onShell(yaw, pitch, scale + bulge * (1 - share ** 3) - 0.035 * smoothstep(share, 0.94, 1));
    },
  });
}

function stripe(color: number): BufferGeometry {
  const rows = 40;
  const places = Array.from({ length: rows + 1 }, (_, row) => {
    const along = MathUtils.lerp(STRIPE.from, STRIPE.to, row / rows);
    const middle = along <= Math.PI / 2 ? onShell(0, along, STRIPE.above) : onShell(Math.PI, Math.PI - along, STRIPE.above);
    return [-1, 1].map((side) => middle.clone().add(new Vector3(side * STRIPE.half, -0.0012, 0)));
  }).flat();
  const faces = Array.from({ length: rows }, (_, row) => [row * 2, row * 2 + 2, row * 2 + 1, row * 2 + 1, row * 2 + 2, row * 2 + 3]).flat();
  const shape = new BufferGeometry().setFromPoints(places).setIndex(faces);
  shape.computeVertexNormals();
  return tinted(shape, color);
}

export function createHelmet({ helmet, visor, stripe: accent, rib }: Paint): Group {
  const shell = patch({ rows: 40, round: 72, dye: () => new Color(helmet), at: (angle, share) => {
    const pitch = Math.PI / 2 - share * 2.62;
    const inward = 1 - 0.16 * smoothstep(share, 0.93, 1);
    return onShell(-angle, pitch, inward);
  } });
  const caps = [-1, 1].map((side) => tinted(new CylinderGeometry(0.017, 0.019, 0.01, 28).applyMatrix4(new Matrix4().makeTranslation(MIDDLE.x + side * (REACH.x + 0.002), MIDDLE.y - 0.03, MIDDLE.z + 0.02).multiply(new Matrix4().makeRotationZ(-side * Math.PI / 2))), rib));
  const hard = new Mesh(joined([shell, visorPane(0.075, { scale: 1.006, bulge: 0, color: rib }), stripe(accent), ...caps]), new MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }));
  const glass = new Mesh(visorPane(0, { scale: RIM, bulge: VISOR.bulge, color: visor }), new MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.55, envMapIntensity: 1.3 }));
  for (const part of [hard, glass]) part.receiveShadow = true;
  return new Group().add(hard, glass);
}
