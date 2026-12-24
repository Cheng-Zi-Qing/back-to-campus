import { DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry } from "three";
import type { Material } from "three";
import {
  ASHLAR_TILE_METERS,
  createAshlarTextures,
  createPatinaTextures,
  createSmoothStoneTextures,
  ROOF_TILE_METERS,
  SMOOTH_TILE_METERS,
} from "../../../src/architecture/stoneTextures";
import { createParts } from "../../../src/architecture/partMeshes";
import { WINDOW_GLASS } from "../../../src/architecture/windowLights";
import type { SurfaceTextures } from "../../../src/architecture/stoneTextures";
import { drawTexture } from "../../../src/campus/canvasTextures";
import { requirePresent } from "../../../src/invariant";
import type { Random } from "../../../src/random";
import { buildOldCapitol } from "./oldCapitol";
import type { OldCapitolMaterial } from "./oldCapitol";

const BANNER_X = -12.8;

export function createOldCapitol(random: Random): Group {
  const group = createParts(buildOldCapitol(), createMaterials(random));
  group.add(createBanner(-4), createBanner(4));
  return group;
}

function createBanner(z: number): Mesh {
  const map = drawTexture(256, 768, (context) => {
    context.fillStyle = "#141316";
    context.fillRect(0, 0, 256, 768);
    context.translate(128, 384);
    context.rotate(Math.PI / 2);
    context.fillStyle = "#f4c430";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "900 190px Rockwell, Georgia, serif";
    context.fillText("IOWA", 0, 8, 620);
  });
  const banner = new Mesh(new PlaneGeometry(1.55, 4.7), new MeshStandardMaterial({ map, roughness: 0.95, side: DoubleSide }));
  banner.rotation.y = -Math.PI / 2;
  banner.position.set(BANNER_X, 8.3, z);
  banner.castShadow = true;
  return banner;
}

function createMaterials(random: Random): Readonly<Record<OldCapitolMaterial, Material>> {
  const stone = (textures: SurfaceTextures, tileMeters: number, bumpScale: number): MeshStandardMaterial => {
    for (const texture of [textures.color, textures.relief]) texture.repeat.setScalar(1 / tileMeters);
    return new MeshStandardMaterial({ map: textures.color, bumpMap: textures.relief, bumpScale, roughness: 0.92, side: DoubleSide });
  };
  const roofMetal = stone(createPatinaTextures(random), ROOF_TILE_METERS, 0.2);
  Object.assign(roofMetal, { metalness: 0.12, roughness: 0.62 });
  return {
    ashlar: stone(createAshlarTextures(random), ASHLAR_TILE_METERS, 2.4),
    smoothStone: stone(createSmoothStoneTextures(random), SMOOTH_TILE_METERS, 0.9),
    paintedWood: new MeshStandardMaterial({ color: 0xc9b99f, roughness: 0.72, side: DoubleSide }),
    roofMetal: requirePresent(roofMetal, "roof material"),
    gold: new MeshStandardMaterial({ color: 0xe9b84c, metalness: 1, roughness: 0.3, side: DoubleSide }),
    glass: new MeshPhysicalMaterial({ name: WINDOW_GLASS, color: 0x10161b, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    curtain: new MeshStandardMaterial({ color: 0x6f7778, roughness: 0.35 }),
    sash: new MeshStandardMaterial({ color: 0xc3b498, roughness: 0.7 }),
    door: new MeshStandardMaterial({ color: 0xad9c80, roughness: 0.7 }),
    ironwork: new MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.4, metalness: 0.3 }),
  };
}
