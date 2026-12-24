import { addBox, addCurtain } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { setBack } from "./glazedWall";
import { addPlainWall } from "./parapetBlock";
import type { FacadeFrame, Opening } from "./parts";
import { addGablePeak } from "./romanesque";

type Look = Readonly<{ plaster: FacadeMaterial; timber: FacadeMaterial }>;
export type TimberedGable = Look & Readonly<{ bottom: number; eaves: number; peak: number; spacing: number; bands: readonly number[]; windows?: readonly Opening[] }>;
const STUD = 0.14;
const BAND = 0.2;
const FRONT = 0.05;
const CASING = 0.13;

export function addTimberedGable(kit: Kit, frame: FacadeFrame, { bottom, eaves, peak, spacing, bands, windows = [], plaster, timber }: TimberedGable): void {
  const { width } = frame;
  if (eaves > bottom) addPlainWall(kit, frame, { bottom, top: eaves, material: plaster });
  addGablePeak(kit, frame, { base: eaves, peak, wall: plaster, coping: timber });
  const roofAt = (x: number): number => eaves + ((peak - eaves) * Math.min(x, width - x)) / (width / 2);
  const count = Math.round(width / spacing);
  for (let index = 1; index < count; index++) {
    const x = (index * width) / count;
    addBox(kit, frame, timber, { x, bottom, top: Math.max(bottom + BAND, roofAt(x) - 0.2), width: STUD, back: 0, front: FRONT });
  }
  for (const band of bands) {
    const inset = Math.max(0, ((band + BAND - eaves) * width) / 2 / (peak - eaves));
    addBox(kit, frame, timber, { x: width / 2, bottom: band, top: band + BAND, width: width - 2 * inset, back: 0, front: FRONT + 0.02 });
  }
  for (const window of windows) addSurfaceWindow(kit, frame, window, timber);
}

export function addSurfaceWindow(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening, casing: FacadeMaterial): void {
  addBox(kit, frame, casing, { x, bottom: bottom - CASING, top: bottom + height + CASING, width: width + 2 * CASING, back: 0, front: FRONT + 0.05 });
  addCurtain(kit, setBack(frame, -(FRONT + 0.06)), { left: x - width / 2, right: x + width / 2, bottom, top: bottom + height, columns: 3, rows: 4, frameMaterial: "door" });
}
