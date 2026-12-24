import { Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import type { Material, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createLawnTexture, LAWN_TILE_METERS } from "./assets/grass/lawnTexture";
import { pick } from "./assets/trees/chooseSpecies";
import { randomBetween } from "./random";
import type { Random } from "./random";

const CONCRETE_GAIN = [2.9, 2.95, 2.95] as const;
const PATH = { z: 6.4, width: 6.4 } as const;
const LAWN = { west: -9, east: 13, wallGap: 0.12, south: 3.2, north: -3 } as const;
const TUFTS = 90000;
const LEAF_COUNT = 260;
const LEAF_KINDS = 8;
const LEAF_COLORS = [0xc79a3a, 0xb5762c, 0x8f5a2a, 0xd1ae4a, 0x7c6a34] as const;
const GRASS_COLORS = [0x9fae62, 0x8da257, 0xb3b06e, 0xc2b27c] as const;
const TUFT_NAMES = /medium|small|single/;
type Spot = Readonly<{ x: number; z: number }>;

export async function createSampleGround(random: Random): Promise<Group> {
  const group = new Group();
  const path = await concrete(CONCRETE_GAIN);
  const lawnMap = createLawnTexture(random);
  lawnMap.repeat.setScalar(70 / LAWN_TILE_METERS);
  const soil = new MeshStandardMaterial({ map: lawnMap, roughness: 0.95 });
  const base = new Mesh(new PlaneGeometry(70, 70).rotateX(-Math.PI / 2), soil);
  const slabs = Array.from({ length: 12 }, (_, index) => {
    const slab = new Mesh(new PlaneGeometry(1.79, PATH.width).rotateX(-Math.PI / 2), path);
    slab.position.set(-9 + index * 1.8, 0.035, PATH.z);
    return slab;
  });
  for (const mesh of [base, ...slabs]) mesh.receiveShadow = true;
  return group.add(base, ...slabs, await createTufts(random), await createFallenLeaves(random));
}

async function concrete(gain: readonly [number, number, number]): Promise<MeshStandardMaterial> {
  const load = async (kind: string): Promise<Texture> => {
    const texture = await new TextureLoader().loadAsync(`/samples/concrete_${kind}.jpg`);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 16;
    return texture;
  };
  const [map, normalMap, roughnessMap] = await Promise.all([load("color"), load("normal"), load("rough")]);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, normalMap, roughnessMap, color: new Color().setRGB(...gain) });
}

function lawnSpot(random: Random): Spot {
  for (;;) {
    const spot = { x: randomBetween(random, LAWN.west, LAWN.east), z: randomBetween(random, LAWN.north, LAWN.south) };
    const isInsideHall = spot.x > -LAWN.wallGap && spot.x < 9 + LAWN.wallGap && spot.x > -9 && spot.z < LAWN.wallGap && spot.z > -5.2 - LAWN.wallGap;
    if (!isInsideHall) return spot;
  }
}

async function createTufts(random: Random): Promise<Group> {
  const { scene } = await new GLTFLoader().loadAsync("/samples/grass/grass.gltf");
  const tufts: Mesh[] = [];
  scene.traverse((part) => { if (part instanceof Mesh && TUFT_NAMES.test(part.name)) tufts.push(part); });
  const group = new Group();
  for (const tuft of tufts) {
    const material = new MeshStandardMaterial({ map: (tuft.material as MeshStandardMaterial).map, side: DoubleSide, roughness: 0.8 });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <map_fragment>", "#include <map_fragment>\nfloat leafLevel = max(diffuseColor.r, diffuseColor.g);\nif (leafLevel < 0.03) discard;\ndiffuseColor.rgb *= max(2.4, 0.2 / leafLevel);")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;");
    };
    group.add(scatter(tuft, material, { count: Math.round(TUFTS / tufts.length), colors: GRASS_COLORS, random, size: [0.45, 0.9], place: lawnSpot, lift: 0, tilt: 0.15 }));
  }
  return group;
}

async function createFallenLeaves(random: Random): Promise<Group> {
  const group = new Group();
  const maps = await Promise.all(Array.from({ length: LEAF_KINDS }, (_, index) => new TextureLoader().loadAsync(`/textures/leaves/blade_${index}.png`)));
  const shape = new PlaneGeometry(0.045, 0.1, 2, 4).rotateX(-Math.PI / 2);
  const points = shape.getAttribute("position");
  for (let index = 0; index < points.count; index++) points.setY(index, 0.012 * Math.cos(points.getZ(index) * 40) + Math.abs(points.getX(index)) * 0.35);
  shape.computeVertexNormals();
  const place = (): Spot => ({ x: randomBetween(random, LAWN.west, LAWN.east), z: 0.1 + random() ** 1.6 * 8 });
  for (const map of maps) {
    map.colorSpace = SRGBColorSpace;
    const material = new MeshStandardMaterial({ map, alphaTest: 0.5, side: DoubleSide, roughness: 0.7 });
    group.add(scatter(new Mesh(shape), material, { count: Math.round(LEAF_COUNT / LEAF_KINDS), colors: LEAF_COLORS, random, size: [0.7, 1.3], place, lift: 0.045, tilt: 0.3 }));
  }
  return group;
}

type Scatter = Readonly<{ count: number; colors: readonly number[]; random: Random; size: readonly [number, number]; place: (random: Random) => Spot; lift: number; tilt: number }>;

function scatter(source: Mesh, material: Material, { count, colors, random, size, place, lift, tilt }: Scatter): InstancedMesh {
  const mesh = new InstancedMesh(source.geometry, material, count);
  for (let index = 0; index < count; index++) {
    const { x, z } = place(random);
    const turn = new Quaternion().setFromEuler(new Euler(randomBetween(random, -tilt, tilt), random() * Math.PI * 2, randomBetween(random, -tilt, tilt)));
    mesh.setMatrixAt(index, new Matrix4().compose(new Vector3(x, lift, z), turn, new Vector3().setScalar(randomBetween(random, ...size))));
    mesh.setColorAt(index, new Color(pick(colors, random)).multiplyScalar(randomBetween(random, 0.8, 1.15)));
  }
  mesh.receiveShadow = true;
  return mesh;
}
