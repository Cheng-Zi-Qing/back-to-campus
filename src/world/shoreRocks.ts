import { Color, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, OctahedronGeometry, Quaternion, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { GroundHeight } from "./buildings/massing";
import { groupIntoChunks } from "./chunks";
import type { Planner } from "./planner";
import { shadeAsStone } from "./stoneShading";

export type ShoreRock = readonly [x: number, z: number, size: number];
type RockyShore = Readonly<{ groundAt: GroundHeight; waterLevel: number; planner?: Pick<Planner, "plan"> }>;
type PlacedRock = Readonly<{ x: number; z: number; matrix: Matrix4; color: Color; shape: number }>;

const CHUNK_METERS = 120;
const SHAPE_COUNT = 4;
const TONES = [0x8d8a83, 0xa39c8f, 0x77746e, 0xa68f6d, 0x97714a, 0xb3aea2] as const;
const RUBBLE_TONES = [0xb9b0a0, 0xa89f90, 0xc4bcae, 0x9c9488, 0xb0a28c] as const;
const LARGEST_RUBBLE = 0.52;
const TILT = 0.5;
const PROUD_SHARE = 0.15;
const SLOPE_REACH = 1;
const PIXELS_PER_RADIAN = 1100;
const FINE_FROM_PIXELS = 12;
const PLAIN_FROM_PIXELS = 3;
type StoneShapes = Readonly<{ fine: BufferGeometry; plain: BufferGeometry; coarse: BufferGeometry }>;

export function createShoreRocks(rocks: readonly ShoreRock[], { groundAt, waterLevel, planner }: RockyShore, random: Random): Group {
  const group = new Group();
  if (rocks.length === 0) return group;
  const shapes = Array.from({ length: SHAPE_COUNT }, () => quarriedStone(random));
  const material = createStoneMaterial(waterLevel);
  const placed = rocks.map((rock) => placeRock(rock, groundAt, random));
  for (const { items } of groupIntoChunks(placed, CHUNK_METERS, (rock) => rock)) {
    shapes.forEach((stone, shape) => {
      const own = items.filter((rock) => rock.shape === shape);
      if (own.length === 0) return;
      const mesh = new InstancedMesh(stone.fine, material, own.length);
      own.forEach(({ matrix, color }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      planShape(mesh, stone, planner);
    });
  }
  return group;
}

function createStoneMaterial(waterLevel: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader, shadeAsStone(shader, waterLevel));
  };
  return material;
}

function placeRock([x, z, size]: ShoreRock, groundAt: GroundHeight, random: Random): PlacedRock {
  const turn = new Quaternion().setFromEuler(new Euler(randomBetween(random, -TILT, TILT), random() * Math.PI * 2, randomBetween(random, -TILT, TILT)));
  const scale = new Vector3(size * randomBetween(random, 0.8, 1.25), size * randomBetween(random, 0.55, 0.8), size * randomBetween(random, 0.65, 0.95));
  const uphill = slopeNormal(x, z, groundAt);
  const lying = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), uphill).multiply(turn);
  const matrix = new Matrix4().compose(new Vector3(x, groundAt(x, z), z).addScaledVector(uphill, size * PROUD_SHARE), lying, scale);
  const tones = size < LARGEST_RUBBLE ? RUBBLE_TONES : TONES;
  const tone = tones[Math.floor(random() * tones.length)] ?? tones[0];
  return { x, z, matrix, color: new Color(tone).multiplyScalar(randomBetween(random, 0.8, 1.1)), shape: Math.floor(random() * SHAPE_COUNT) };
}

function slopeNormal(x: number, z: number, groundAt: GroundHeight): Vector3 {
  const fallX = groundAt(x - SLOPE_REACH, z) - groundAt(x + SLOPE_REACH, z);
  const fallZ = groundAt(x, z - SLOPE_REACH) - groundAt(x, z + SLOPE_REACH);
  return new Vector3(fallX, 2 * SLOPE_REACH, fallZ).normalize();
}

function planShape(mesh: InstancedMesh, { fine, plain, coarse }: StoneShapes, planner: RockyShore["planner"]): void {
  mesh.computeBoundingSphere();
  if (planner === undefined || mesh.boundingSphere === null) return;
  const largest = Math.max(...Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    return 2 * matrix.getMaxScaleOnAxis();
  }));
  planner.plan({ middle: mesh.boundingSphere.center, reach: mesh.boundingSphere.radius, show: (meters) => {
    const pixels = (largest * PIXELS_PER_RADIAN) / Math.max(1, meters);
    mesh.geometry = pixels >= FINE_FROM_PIXELS ? fine : pixels >= PLAIN_FROM_PIXELS ? plain : coarse;
  } });
}

function quarriedStone(random: Random): StoneShapes {
  const cuts = Array.from({ length: 7 }, () => ({ facing: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), depth: randomBetween(random, 0.55, 0.8) }));
  const fine = cutStone(new IcosahedronGeometry(1, 1), cuts);
  return { fine, plain: asBigAs(fine, cutStone(new IcosahedronGeometry(1, 0), cuts)), coarse: asBigAs(fine, cutStone(new OctahedronGeometry(1, 0), cuts)) };
}

function asBigAs(model: BufferGeometry, stone: BufferGeometry): BufferGeometry {
  const share = Math.cbrt(volumeOf(model) / volumeOf(stone));
  return stone.scale(share, share, share);
}

function volumeOf(stone: BufferGeometry): number {
  const corners = stone.getAttribute("position");
  const order = stone.index?.array ?? [];
  const cornerAt = (index: number): Vector3 => new Vector3().fromBufferAttribute(corners, order[index] ?? 0);
  return Array.from({ length: order.length / 3 }, (_, face) => cornerAt(face * 3).dot(cornerAt(face * 3 + 1).cross(cornerAt(face * 3 + 2))) / 6).reduce((sum, part) => sum + part, 0);
}

function cutStone(ball: BufferGeometry, cuts: readonly Readonly<{ facing: Vector3; depth: number }>[]): BufferGeometry {
  const stone = mergeVertices(ball.deleteAttribute("normal").deleteAttribute("uv"));
  const corners = stone.getAttribute("position");
  for (let index = 0; index < corners.count; index++) {
    const corner = new Vector3().fromBufferAttribute(corners, index);
    for (const { facing, depth } of cuts) {
      const beyond = corner.dot(facing) - depth;
      if (beyond > 0) corner.addScaledVector(facing, -beyond);
    }
    corners.setXYZ(index, corner.x, corner.y, corner.z);
  }
  stone.computeVertexNormals();
  return stone;
}
