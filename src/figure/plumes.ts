import { Color, DoubleSide, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { strip } from "./surface";

export type Plumes = Readonly<{ mesh: InstancedMesh; burst: (from: Vector3) => void; advance: (seconds: number) => void }>;
type Plume = Readonly<{ at: Vector3; velocity: Vector3; axis: Vector3; turn: number; age: number }>;

const COUNT = 34;
const GOLDEN_ANGLE = 2.399963;
const LASTS = 1.5;
const SINKS = 0.9;
const DRAG = 3.4;
const OUT = { least: 2.2, more: 2.4 } as const;
const COLORS = [0x3b2a1e, 0xefe4cd, 0x6b472c, 0x96401d] as const;

export function createPlumes(): Plumes {
  const shape = strip({ rows: 6, across: 2, dye: () => new Color(1, 1, 1), at: (aside, share) => new Vector3(aside * 0.024 * Math.sqrt(Math.max(0, 1 - (share * 2 - 1) ** 4)), 0.03 * share * share - 0.006 * aside * aside, (share - 0.5) * 0.2) });
  const mesh = new InstancedMesh(shape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }), COUNT);
  Array.from({ length: COUNT }, (_, index) => mesh.setColorAt(index, new Color(COLORS[index % COLORS.length])));
  mesh.frustumCulled = false;
  mesh.visible = false;
  let plumes: readonly Plume[] = [];

  return {
    mesh,
    burst: (from) => {
      plumes = Array.from({ length: COUNT }, (_, index) => {
        const height = 1 - ((index + 0.5) / COUNT) * 1.6;
        const [level, angle] = [Math.sqrt(Math.max(0.05, 1 - height * height)), index * GOLDEN_ANGLE];
        const out = new Vector3(Math.cos(angle) * level, height * 0.8, Math.sin(angle) * level);
        return { at: from.clone().addScaledVector(out, 0.18), velocity: out.clone().multiplyScalar(OUT.least + OUT.more * ((index * 0.618) % 1)), axis: new Vector3(Math.sin(index * 1.7), Math.cos(index * 2.3), Math.sin(index * 3.1)).normalize(), turn: index, age: (index % 5) * 0.03 };
      });
    },
    advance: (seconds) => {
      plumes = plumes.map(({ at, velocity, axis, turn, age }) => {
        const slowed = velocity.clone().multiplyScalar(Math.exp(-DRAG * seconds)).add(new Vector3(0, -SINKS * (1 - Math.exp(-DRAG * seconds)), 0));
        return { at: at.clone().addScaledVector(slowed, seconds), velocity: slowed, axis, turn: turn + (1.5 + velocity.length() * 2) * seconds, age: age + seconds };
      }).filter(({ age }) => age < LASTS);
      mesh.visible = plumes.length > 0;
      mesh.count = plumes.length;
      plumes.forEach(({ at, axis, turn, age }, index) => mesh.setMatrixAt(index, new Matrix4().compose(at, new Quaternion().setFromAxisAngle(axis, turn), new Vector3().setScalar(1 - MathUtils.smoothstep(age, LASTS * 0.6, LASTS)))));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.updateMatrixWorld(true);
    },
  };
}
