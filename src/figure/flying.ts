import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Vector3 } from "three";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Underfoot } from "./underfoot";
import type { Wash } from "./downwash";

type Speck = Readonly<{ place: Vector3; velocity: Vector3; age: number; life: number; size: number; growth: number; weight: number; drag: number; opacity: number; color: readonly [number, number, number] }>;
type Kind = Readonly<{ color: readonly [number, number, number]; size: readonly [number, number]; growth: number; weight: number; drag: number; opacity: number; life: readonly [number, number]; lift: number }>;
type Blast = Readonly<{ at: Vector3; wash: Wash; underfoot: Underfoot; seconds: number }>;
type Rolling = Readonly<{ at: Vector3; velocity: Vector3; underfoot: Underfoot; seconds: number }>;
export type Loose = Readonly<{ mesh: InstancedMesh; blast: (blast: Blast) => void; roll: (rolling: Rolling) => void; advance: (seconds: number) => void }>;

const MOST = 640;
const DUST: Kind = { color: [0.62, 0.55, 0.45], size: [0.1, 0.22], growth: 0.85, weight: -0.12, drag: 2.3, opacity: 0.24, life: [0.7, 1.7], lift: 0.35 };
const KINDS: Readonly<Record<Underfoot, readonly Kind[]>> = {
  paving: [DUST],
  ballast: [{ ...DUST, opacity: 0.32 }],
  lawn: [{ ...DUST, color: [0.5, 0.5, 0.34], opacity: 0.13 }, { color: [0.3, 0.5, 0.1], size: [0.018, 0.04], growth: 0, weight: 5.5, drag: 1.3, opacity: 0.95, life: [0.5, 1.1], lift: 1.6 }],
  water: [{ color: [0.9, 0.94, 0.97], size: [0.016, 0.036], growth: 0, weight: 9.8, drag: 0.5, opacity: 0.8, life: [0.3, 0.7], lift: 2.4 }],
};
const PER_SECOND = 210;
const OUTWARD = [2.6, 5.4] as const;
const ROLLED = { from: 2.2, perMeter: 2.4, opacity: 0.55 } as const;
const HEADER = "attribute vec4 aLook;\nvarying vec4 vLook;\nvarying vec2 vCorner;";

export function createLoose(random: Random): Loose {
  const quad = new PlaneGeometry(2, 2);
  const looks = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  quad.setAttribute("aLook", looks);
  const material = new MeshLambertMaterial({ transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${HEADER}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
      .replace("#include <begin_vertex>", "vLook = aLook;\nvCorner = position.xy;\nvec3 transformed = vec3(0.0);")
      .replace("#include <project_vertex>", "#include <project_vertex>\nmvPosition.xy += position.xy * length(instanceMatrix[0].xyz);\ngl_Position = projectionMatrix * mvPosition;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${HEADER.replace("attribute vec4 aLook;\n", "")}`)
      .replace("#include <color_fragment>", "float inside = max(0.0, 1.0 - dot(vCorner, vCorner));\ndiffuseColor = vec4(vLook.rgb, vLook.a * inside * sqrt(inside));");
  };
  const mesh = new InstancedMesh(quad, material, MOST);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  let specks: readonly Speck[] = [];
  let owed = { blast: 0, roll: 0 };

  function speck(kind: Kind, { place, velocity }: Pick<Speck, "place" | "velocity">, opacity = kind.opacity): Speck {
    const tone = randomBetween(random, 0.8, 1.15);
    return { place, velocity, age: 0, life: randomBetween(random, ...kind.life), size: randomBetween(random, ...kind.size), growth: kind.growth, weight: kind.weight, drag: kind.drag, opacity, color: [kind.color[0] * tone, kind.color[1] * tone, kind.color[2] * tone] };
  }
  const add = (fresh: readonly Speck[]): void => { specks = [...specks, ...fresh].slice(-MOST); };

  return {
    mesh,
    blast: ({ at, wash: { strength, radius }, underfoot, seconds }) => {
      owed = { ...owed, blast: strength <= 0.02 ? 0 : owed.blast + strength * PER_SECOND * seconds };
      const count = Math.floor(owed.blast);
      owed = { ...owed, blast: owed.blast - count };
      add(Array.from({ length: count }, () => {
        const kinds = KINDS[underfoot];
        const kind = kinds[Math.floor(random() * kinds.length)] ?? DUST;
        const angle = random() * Math.PI * 2;
        const out = radius * randomBetween(random, 0.35, 1.05);
        const pace = randomBetween(random, ...OUTWARD) * (0.35 + strength);
        const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle));
        return speck(kind, { place: at.clone().addScaledVector(outward, out).add(new Vector3(0, 0.03, 0)), velocity: outward.clone().multiplyScalar(pace).add(new Vector3(0, kind.lift * randomBetween(random, 0.3, 1.2) * (0.4 + strength), 0)) }, kind.opacity * Math.min(1, 0.4 + strength));
      }));
    },
    roll: ({ at, velocity, underfoot, seconds }) => {
      const speed = velocity.length();
      if (speed < ROLLED.from || underfoot === "water") return;
      owed = { ...owed, roll: owed.roll + speed * ROLLED.perMeter * seconds };
      const count = Math.floor(owed.roll);
      owed = { ...owed, roll: owed.roll - count };
      const kinds = KINDS[underfoot];
      add(Array.from({ length: count }, () => {
        const kind = kinds[Math.floor(random() * kinds.length)] ?? DUST;
        const stray = new Vector3(randomBetween(random, -0.25, 0.25), randomBetween(random, 0.1, 0.4) * (1 + kind.lift * 0.5), randomBetween(random, -0.25, 0.25));
        return speck({ ...kind, size: [kind.size[0] * 0.5, kind.size[1] * 0.5], growth: kind.growth * 0.4 }, { place: at.clone().add(new Vector3(randomBetween(random, -0.08, 0.08), 0.02, randomBetween(random, -0.08, 0.08))), velocity: velocity.clone().multiplyScalar(0.22).add(stray) }, kind.opacity * ROLLED.opacity);
      }));
    },
    advance: (seconds) => {
      specks = specks.filter(({ age, life }) => age + seconds < life).map((one) => {
        const slowed = Math.exp(-one.drag * seconds);
        const velocity = one.velocity.clone().multiplyScalar(slowed).add(new Vector3(0, -one.weight * seconds, 0));
        return { ...one, velocity, place: one.place.clone().addScaledVector(velocity, seconds), age: one.age + seconds, size: one.size + one.growth * seconds };
      });
      mesh.count = specks.length;
      mesh.visible = specks.length > 0;
      const matrix = new Matrix4();
      specks.forEach(({ place, size, color, opacity, age, life }, index) => {
        mesh.setMatrixAt(index, matrix.makeScale(size, size, size).setPosition(place));
        looks.setXYZW(index, ...color, opacity * Math.min(1, age * 12) * (1 - age / life));
      });
      mesh.instanceMatrix.needsUpdate = true;
      looks.needsUpdate = true;
    },
  };
}
