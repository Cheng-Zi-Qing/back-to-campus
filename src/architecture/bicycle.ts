import { CylinderGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { YardSpot } from "./yardFurniture";

type Joint = readonly [along: number, up: number, aside: number];
type Tube = readonly [from: Joint, to: Joint, radius: number];
const RUBBER: FacadeMaterial = "darkRoof";
const TYRE = 0.022;
const WHEEL = { radius: 0.32, along: 0.51 } as const;
const TUBE = 0.018;
const [REAR, FRONT]: readonly [Joint, Joint] = [[-WHEEL.along, WHEEL.radius + TYRE, 0], [WHEEL.along, WHEEL.radius + TYRE, 0]];
const PEDALS: Joint = [-0.08, 0.3, 0];
const SEAT: Joint = [-0.24, 0.82, 0];
const HEAD: Joint = [0.32, 0.85, 0];
const STEM: Joint = [0.29, 0.98, 0];
const FRAME: readonly Tube[] = [
  [REAR, PEDALS, TUBE], [REAR, SEAT, TUBE], [PEDALS, SEAT, TUBE], [SEAT, HEAD, TUBE], [PEDALS, HEAD, TUBE], [FRONT, STEM, TUBE],
  [[STEM[0], STEM[1], -0.275], [STEM[0], STEM[1], 0.275], TUBE],
];
const SADDLE: Tube = [[-0.39, 0.95, 0], [-0.13, 0.95, 0], 0.05];
const POST: Tube = [SEAT, [-0.27, 0.95, 0], TUBE];
const UP = new Vector3(0, 1, 0);

export function addBicycle(kit: Kit, { x, z, ground, turn = 0, frame }: YardSpot & Readonly<{ frame: FacadeMaterial }>): void {
  const place = new Matrix4().makeRotationY(-turn).setPosition(x, ground, z);
  const addTube = (material: FacadeMaterial, [from, to, radius]: Tube): void => {
    const [start, end] = [new Vector3(...from), new Vector3(...to)];
    const along = end.clone().sub(start);
    const lie = new Matrix4().compose(start.clone().add(end).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(UP, along.clone().normalize()), new Vector3(1, 1, 1));
    kit.add(material, new CylinderGeometry(radius, radius, along.length(), 6), place.clone().multiply(lie));
  };
  for (const [along, up] of [REAR, FRONT]) kit.add(RUBBER, new TorusGeometry(WHEEL.radius, TYRE, 5, 18), place.clone().multiply(new Matrix4().makeTranslation(along, up, 0)));
  for (const tube of FRAME) addTube(frame, tube);
  for (const tube of [SADDLE, POST]) addTube(RUBBER, tube);
}
