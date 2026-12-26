import { CylinderGeometry, Matrix4 } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type IonicPilaster = Readonly<{ x: number; width: number; foot: number; top: number; out: number; flutes: number; stone: FacadeMaterial }>;
const FLUTE = { deep: 0.07, share: 0.66 } as const;
const BASE = [{ from: 0, to: 0.18, past: 0.11 }, { from: 0.18, to: 0.32, past: 0.13 }, { from: 0.32, to: 0.4, past: 0.06 }, { from: 0.4, to: 0.5, past: 0.09 }] as const;
const CAPITAL = { high: 0.62, scroll: 0.23, eye: 0.08, abacus: 0.13 } as const;

export function addIonicPilaster(kit: Kit, frame: FacadeFrame, { x, width, foot, top, out, flutes, stone }: IonicPilaster): void {
  const layer = (bottom: number, upper: number, past: number): void => addBox(kit, frame, stone, { x, bottom, top: upper, width: width + 2 * past, back: 0, front: out + past });
  for (const { from, to, past } of BASE) layer(foot + from * width, foot + to * width, past);
  const [shaft, neck] = [foot + 0.5 * width, top - CAPITAL.high * width];
  addBox(kit, frame, stone, { x, bottom: shaft, top: neck, width, back: 0, front: out - FLUTE.deep });
  const flute = (width * FLUTE.share) / flutes;
  const ridge = (width - flutes * flute) / (flutes + 1);
  for (let index = 0; index <= flutes; index++) addBox(kit, frame, stone, { x: x - width / 2 + ridge / 2 + index * (ridge + flute), bottom: shaft, top: neck, width: ridge, back: out - FLUTE.deep, front: out });
  layer(neck, neck + 0.07 * width, 0.04);
  layer(neck + 0.07 * width, top - CAPITAL.abacus * width, 0.02);
  layer(top - CAPITAL.abacus * width, top, 0.12);
  const level = top - (CAPITAL.abacus + CAPITAL.scroll) * width;
  const facing = new Matrix4().makeRotationX(Math.PI / 2);
  for (const side of [-1, 1]) for (const [radius, front] of [[CAPITAL.scroll * width, out + 0.13], [CAPITAL.eye * width, out + 0.17]] as const) {
    kit.add(stone, new CylinderGeometry(radius, radius, front, 20), placedIn(frame, x + side * width * 0.46, level, front / 2).multiply(facing));
  }
}
