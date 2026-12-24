import type { Ring } from "../world/rings";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type ButtressBlock = Readonly<{ top: number; half: number; out: number; spread: number }>;
export type SlopedButtress = Readonly<{ x: number; foot: number; top: number; tip: number; half: number; run: number; shoulder: number; block: ButtressBlock | null }>;
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];
type Level = Readonly<{ y: number; half: number; out: number }>;

const MATERIAL: FacadeMaterial = "precast";
const DRAIN = { half: 0.17, proud: 0.03, head: 0.9 } as const;

export function addSlopedButtress(kit: Kit, frame: FacadeFrame, buttress: SlopedButtress): void {
  const { x, foot, top, tip, half, shoulder, block } = buttress;
  const stand = block?.top ?? foot;
  const neck = { y: top - shoulder, half, out: tip };
  const toe = { y: stand, half, out: outAt(buttress, stand) };
  const lid: Quad = [[x - half, neck.y, tip], [x + half, neck.y, tip], [x + half, top, 0], [x - half, top, 0]];
  const gussets: readonly Quad[] = [
    [[x + half, neck.y, tip], [x + half, neck.y, 0], [x + half, top, 0], [x + half, top, 0]],
    [[x - half, neck.y, 0], [x - half, neck.y, tip], [x - half, top, 0], [x - half, top, 0]],
  ];
  kit.add(MATERIAL, quadsGeometry([lid, ...gussets, ...batteredQuads(x, toe, neck)]), frame.matrix);
  if (block !== null) {
    const crown = { y: block.top, half: block.half, out: block.out };
    const base = { y: foot, half: block.half + block.spread, out: block.out + block.spread };
    kit.add(MATERIAL, quadsGeometry([topQuad(x, crown), ...batteredQuads(x, base, crown)]), frame.matrix);
  }
  const { half: slot, proud, head } = DRAIN;
  const strip: Quad = [[x - slot, stand, toe.out], [x + slot, stand, toe.out], [x + slot, neck.y - head, outAt(buttress, neck.y - head)], [x - slot, neck.y - head, outAt(buttress, neck.y - head)]];
  kit.add("darkRoof", quadsGeometry([strip]), placedIn(frame, 0, 0, proud));
}

export function buttressRing(frame: FacadeFrame, buttress: SlopedButtress): Ring {
  const { x, half, block } = buttress;
  const side = block === null ? half : block.half + block.spread;
  const out = Math.max(toeOf(buttress), block === null ? 0 : block.out + block.spread);
  return ([[x - side, 0], [x + side, 0], [x + side, out], [x - side, out]] as const).map(([along, away]) => {
    const { elements } = placedIn(frame, along, 0, away);
    return [elements[12], elements[14]] as const;
  });
}

const outAt = ({ top, shoulder, tip, run }: SlopedButtress, y: number): number => tip + (top - shoulder - y) * run;
const toeOf = (buttress: SlopedButtress): number => outAt(buttress, buttress.foot);
const topQuad = (x: number, { y, half, out }: Level): Quad => [[x - half, y, out], [x + half, y, out], [x + half, y, 0], [x - half, y, 0]];

function batteredQuads(x: number, low: Level, high: Level): readonly Quad[] {
  return [
    [[x - low.half, low.y, low.out], [x + low.half, low.y, low.out], [x + high.half, high.y, high.out], [x - high.half, high.y, high.out]],
    [[x + low.half, low.y, low.out], [x + low.half, low.y, 0], [x + high.half, high.y, 0], [x + high.half, high.y, high.out]],
    [[x - low.half, low.y, 0], [x - low.half, low.y, low.out], [x - high.half, high.y, high.out], [x - high.half, high.y, 0]],
  ];
}
