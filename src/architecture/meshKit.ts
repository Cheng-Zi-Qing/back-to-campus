import { Float32BufferAttribute, Vector3 } from "three";
import type { BufferGeometry, Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { requirePresent } from "../invariant";
import { rememberOrder, thickestFirst } from "../world/thickFirst";
import { GRIME, withGrime } from "./grime";
import { LAID_UV } from "./parts";

export type MeshKit<MaterialName extends string> = Readonly<{
  add: (material: MaterialName, geometry: BufferGeometry, placement?: Matrix4) => void;
  build: () => ReadonlyMap<MaterialName, BufferGeometry>;
}>;

export function createMeshKit<MaterialName extends string>(planar: ReadonlySet<MaterialName> = new Set()): MeshKit<MaterialName> {
  const parts = new Map<MaterialName, BufferGeometry[]>();
  return {
    add: (material, geometry, placement) => {
      const loose = geometry.index === null ? geometry.clone() : geometry.toNonIndexed();
      const isLaid = geometry.userData[LAID_UV] === true;
      if (placement !== undefined) loose.applyMatrix4(placement);
      for (const name of Object.keys(loose.attributes)) {
        if (name !== "position" && name !== "normal" && name !== GRIME && !(isLaid && name === "uv")) loose.deleteAttribute(name);
      }
      parts.set(material, [...(parts.get(material) ?? []), isLaid ? loose : projectMetricUvs(loose, planar.has(material))]);
    },
    build: () =>
      new Map(
        [...parts].map(([material, geometries]) => {
          const { sorted, order } = thickestFirst(geometries);
          return [material, rememberOrder(requirePresent(mergeGeometries(evenlyGrimed(sorted)), `merged ${material} geometry`), order)];
        }),
      ),
  };
}

function evenlyGrimed(geometries: readonly BufferGeometry[]): BufferGeometry[] {
  if (!geometries.some((geometry) => geometry.hasAttribute(GRIME))) return [...geometries];
  return geometries.map((geometry) => (geometry.hasAttribute(GRIME) ? geometry : withGrime(geometry, () => 0)));
}

function projectMetricUvs(geometry: BufferGeometry, isPlanar: boolean): BufferGeometry {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const facing = new Vector3();
  const uvs: number[] = [];
  for (let vertex = 0; vertex < position.count; vertex++) {
    facing.fromBufferAttribute(normal, vertex);
    const [x, y, z] = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
    if (Math.abs(facing.y) > 0.75) uvs.push(x, z);
    else if (isPlanar) uvs.push((x * facing.z - z * facing.x) / Math.hypot(facing.x, facing.z), y);
    else if (Math.abs(facing.x) > Math.abs(facing.z)) uvs.push(-Math.sign(facing.x) * z, y);
    else uvs.push(Math.sign(facing.z) * x, y);
  }
  return geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
}
