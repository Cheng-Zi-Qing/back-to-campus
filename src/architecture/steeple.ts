import { ExtrudeGeometry, Matrix4, Shape } from "three";
import { addLoft } from "./collegiateGothic";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { cornersOf } from "./parapetBlock";
import { placedIn, turned } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type Steeple = Readonly<{ center: PlanPoint; width: number; foot: number; shoulder: number; cornice: number; tip: number; finial: number; body: FacadeMaterial; roof: FacadeMaterial; dark: FacadeMaterial }>;

const SIDES = ["north", "east", "south", "west"] as const;
const PLINTH_OUT = 0.1;
const LOUVER = { share: 0.36, sill: 0.12, slat: 0.13, deep: 0.05 } as const;
const PANEL = { aside: 0.36, share: 0.09, front: 0.03 } as const;
const EAVES = [{ out: 0.1, high: 0.12 }, { out: 0.2, high: 0.1 }, { out: 0.3, high: 0.1 }] as const;
const FLARE = { rise: 0.22, share: 0.6 } as const;
const FINIAL = [[0.16, 0], [0.16, 0.05], [0.08, 0.08], [0.15, 0.14], [0.17, 0.22], [0.08, 0.32], [0.14, 0.36], [0.06, 0.42], [0.05, 0.86], [0.1, 0.9], [0.1, 0.95], [0, 1]] as const;

const squareAt = ({ x, z }: PlanPoint, half: number): Plot => ({ x: [x - half, x + half], z: [z - half, z + half] });

export function addLouveredSteeple(kit: Kit, steeple: Steeple): void {
  const { center, width, foot, shoulder, cornice, tip, finial, body, roof } = steeple;
  const square = (half: number): readonly PlanPoint[] => cornersOf(squareAt(center, half));
  const half = width / 2;
  const prism = (size: number, [bottom, top]: readonly [number, number]): void => addLoft(kit, { lower: square(size), upper: square(size), bottom, top, material: body });
  prism(half + PLINTH_OUT, [foot, shoulder]);
  prism(half, [shoulder, cornice]);
  for (const side of SIDES) addLouveredFace(kit, frameOf(squareAt(center, half), side), steeple);
  const eaves = EAVES.reduce((level, { out, high }) => {
    prism(half + out, [level, level + high]);
    return level + high;
  }, cornice);
  const [wide, waist] = [half + 0.36, (half + 0.36) * FLARE.share];
  const knee = eaves + (tip - eaves) * FLARE.rise;
  addLoft(kit, { lower: square(wide), upper: square(waist), bottom: eaves, top: knee, material: roof });
  addLoft(kit, { lower: square(waist), upper: square(0.1), bottom: knee, top: tip, material: roof });
  kit.add(body, turned(FINIAL.map(([radius, share]) => [radius, share * (finial - tip)] as const), 14), new Matrix4().makeTranslation(center.x, tip, center.z));
}

function addLouveredFace(kit: Kit, frame: FacadeFrame, { shoulder, cornice, body, dark }: Steeple): void {
  const middle = frame.width / 2;
  const radius = (frame.width * LOUVER.share) / 2;
  const [sill, springing] = [shoulder + LOUVER.sill, cornice - 0.12 - radius];
  const opening = new Shape().moveTo(-radius, sill).lineTo(radius, sill).lineTo(radius, springing).absarc(0, springing, radius, 0, Math.PI, false).lineTo(-radius, sill);
  kit.add(dark, new ExtrudeGeometry(opening, { depth: 0.015, bevelEnabled: false }), placedIn(frame, middle, 0, 0));
  for (let level = sill + LOUVER.slat / 2; level < springing + radius * 0.85; level += LOUVER.slat) {
    const reach = level < springing ? radius : Math.sqrt(radius ** 2 - (level - springing) ** 2);
    addBox(kit, frame, dark, { x: middle, bottom: level, top: level + LOUVER.slat * 0.45, width: 2 * reach, back: 0, front: LOUVER.deep });
  }
  for (const side of [-1, 1]) {
    addBox(kit, frame, body, { x: middle + side * PANEL.aside * frame.width, bottom: sill + 0.05, top: springing + radius * 0.6, width: PANEL.share * frame.width, back: 0, front: PANEL.front });
    addBox(kit, frame, body, { x: middle + side * (radius + 0.03), bottom: sill, top: springing, width: 0.06, back: 0, front: LOUVER.deep + 0.02 });
  }
}

export type OpenShutters = Readonly<{ x: number; sill: number; springing: number; rise: number; halfOpening: number; width: number; material: FacadeMaterial }>;
const SHUTTER = { thick: 0.05, back: 0.03, slat: 0.1, border: 0.05, board: 0.55, shade: "greyMetal" } as const;

export function addOpenShutters(kit: Kit, frame: FacadeFrame, { x, sill, springing, rise, halfOpening, width, material }: OpenShutters): void {
  for (const side of [-1, 1]) {
    const inner = x + side * halfOpening;
    const outline = new Shape().moveTo(0, sill).lineTo(side * width, sill).lineTo(side * width, springing + rise).quadraticCurveTo(0, springing + rise, 0, springing).lineTo(0, sill);
    kit.add(material, new ExtrudeGeometry(outline, { depth: SHUTTER.thick, bevelEnabled: false }), placedIn(frame, inner, 0, SHUTTER.back));
    addBox(kit, frame, SHUTTER.shade, { x: inner + (side * width) / 2, bottom: sill + 0.1, top: springing - 0.05, width: width - 2 * SHUTTER.border, back: SHUTTER.back + SHUTTER.thick, front: SHUTTER.back + SHUTTER.thick + 0.004 });
    for (let level = sill + 0.1; level < springing - 0.05; level += SHUTTER.slat) {
      addBox(kit, frame, material, { x: inner + (side * width) / 2, bottom: level, top: level + SHUTTER.slat * SHUTTER.board, width: width - 2 * SHUTTER.border, back: SHUTTER.back + SHUTTER.thick, front: SHUTTER.back + SHUTTER.thick + 0.025 });
    }
  }
}
