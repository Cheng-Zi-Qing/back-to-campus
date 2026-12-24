import { CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Vector2 } from "three";
import type { PlanPoint } from "../architecture/parts";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";
import { isInsideRing, placeAlong } from "./rings";

const LAMP_SPACING = 27;
const LAMP_GAP = 9;
const LAMP_KINDS: ReadonlySet<string> = new Set(["footway", "path", "pedestrian"]);
const POST_PROFILE = [[0.24, 0], [0.24, 0.12], [0.17, 0.2], [0.15, 0.62], [0.09, 0.78], [0.06, 1], [0.045, 2.75], [0.09, 2.82], [0.05, 2.9], [0.12, 3.0]] as const;
const CAP_PROFILE = [[0.24, 3.46], [0.2, 3.54], [0.08, 3.66], [0.03, 3.72], [0.03, 3.82], [0, 3.86]] as const;

export function lampPositions({ lines, lampArea, buildings, terrainCuts }: MapSummary): PlanPoint[] {
  return lines
    .filter(({ kind, bridge, tunnel }) => LAMP_KINDS.has(kind) && !bridge && !tunnel)
    .flatMap(({ points, width }) => placeAlong(points, { spacing: LAMP_SPACING, offset: width / 2 + 0.7 }))
    .filter(({ x, z }) => x > lampArea.west && x < lampArea.east && z > lampArea.north && z < lampArea.south)
    .filter(({ x, z }) => ![...terrainCuts, ...buildings.map(({ ring }) => ring)].some((ring) => isInsideRing(ring, x, z)))
    .reduce<PlanPoint[]>((kept, lamp) => (kept.some(({ x, z }) => Math.hypot(x - lamp.x, z - lamp.z) < LAMP_GAP) ? kept : [...kept, lamp]), []);
}

export type Lamps = Readonly<{ group: Group; setGlow: (strength: number) => void }>;

export function createLamps(summary: MapSummary, terrain: HeightGrid): Lamps {
  const positions = lampPositions(summary);
  const iron = new MeshStandardMaterial({ color: 0x15171a, roughness: 0.45, metalness: 0.5 });
  const globe = new MeshStandardMaterial({ color: 0xf3e6c8, roughness: 0.4, emissive: 0xffc27a, emissiveIntensity: 0.25 });
  const lathe = (profile: readonly (readonly [number, number])[]) => new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), 10);
  const parts = [
    new InstancedMesh(lathe(POST_PROFILE), iron, positions.length),
    new InstancedMesh(lathe(CAP_PROFILE), iron, positions.length),
    new InstancedMesh(new CylinderGeometry(0.19, 0.12, 0.46, 8).translate(0, 3.23, 0), globe, positions.length),
  ];
  const group = new Group();
  for (const part of parts) {
    positions.forEach(({ x, z }, index) => part.setMatrixAt(index, new Matrix4().makeTranslation(x, terrain.heightAt(x, z), z)));
    part.castShadow = true;
    group.add(part);
  }
  return {
    group,
    setGlow: (strength) => {
      globe.emissiveIntensity = strength;
    },
  };
}
