import { Group, Mesh } from "three";
import type { WindowLights } from "../../architecture/windowLights";
import type { Random } from "../../random";
import { groupIntoChunks } from "../chunks";
import type { HeightGrid } from "../heightGrid";
import type { Building } from "../mapPackage";
import { cornerOf, createRoofs } from "./flatRoofs";
import type { RoofSource } from "./flatRoofs";
import { flatPartsOf, hasPitchedRoof, planBuilding } from "./massing";
import type { BuildingPlan } from "./massing";
import { roofBoxTops } from "./roofBoxes";
import { createWriters, SURFACE_KEYS } from "./meshWriter";
import { createSurfaceMaterials } from "./surfaces";
import { writeBuilding } from "./writeBuilding";
import type { Detail } from "./writeBuilding";

export type Buildings = Readonly<{ group: Group; follow: (viewer: Readonly<{ x: number; z: number }>) => void }>;
type BuildingSource = RoofSource & Readonly<{ terrain: HeightGrid; windowLights: WindowLights }>;

const CHUNK_METERS = 160;
const NEAR_METERS = 260;
const LEAVE_METERS = 300;

export async function createBuildings(buildings: readonly Building[], source: BuildingSource, random: Random): Promise<Buildings> {
  const materials = await createSurfaceMaterials(random);
  source.windowLights.addTo(materials.glass);
  const group = new Group();
  const meshesOf = (plans: readonly BuildingPlan[], detail: Detail): Group => {
    const own = createWriters();
    const writers = detail === "far" ? { ...own, void: own.paint, concrete: own.paint, metal: own.paint } : own;
    for (const plan of plans) writeBuilding(writers, plan, { detail, roofAt: source.roofs.heightAt });
    const meshes = new Group();
    for (const key of SURFACE_KEYS) {
      const geometry = own[key].geometry();
      if (geometry === null) continue;
      const mesh = new Mesh(geometry, materials[key]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      meshes.add(mesh);
    }
    group.add(meshes);
    return meshes;
  };
  const chunks = groupIntoChunks(buildings, CHUNK_METERS, cornerOf).map(({ x, z, items }) => {
    const plans = items.map((building) => planBuilding(building, source.terrain.heightAt));
    return { x, z, plans, far: meshesOf(plans, "far"), near: null as Group | null };
  });
  group.add(createRoofs(buildings.filter((building) => !hasPitchedRoof(building)).flatMap((building) => [...flatPartsOf(building), ...roofBoxTops(building)]), source));

  const showNear = (chunk: (typeof chunks)[number], isNear: boolean): void => {
    chunk.far.visible = !isNear;
    if (chunk.near !== null) chunk.near.visible = isNear;
  };
  const follow: Buildings["follow"] = (viewer) => {
    const ranked = chunks.map((chunk) => ({ chunk, distance: Math.hypot(chunk.x - viewer.x, chunk.z - viewer.z) }));
    for (const { chunk, distance } of ranked) {
      if (chunk.near === null) continue;
      if (distance < NEAR_METERS) showNear(chunk, true);
      else if (distance > LEAVE_METERS) showNear(chunk, false);
    }
    const next = ranked.filter(({ chunk, distance }) => chunk.near === null && distance < NEAR_METERS).sort((a, b) => a.distance - b.distance)[0];
    if (next === undefined) return;
    next.chunk.near = meshesOf(next.chunk.plans, "near");
    showNear(next.chunk, true);
  };
  return { group, follow };
}
