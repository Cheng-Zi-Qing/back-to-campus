import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";
import { requirePresent } from "../invariant";
import { addStrut } from "./strut";
import type { WallPoint } from "./strut";

export type BlockCornice = Readonly<{ path: readonly WallPoint[]; out: number; high: number; spacing: number; material: FacadeMaterial }>;
const CROWN_SHARE = 0.4;
const BOARD_OUT = 0.1;
const BLOCK = { wide: 0.13, highShare: 0.3, outShare: 0.7 } as const;

export function addBlockCornice(kit: Kit, frame: FacadeFrame, { path, out, high, spacing, material }: BlockCornice): void {
  path.slice(1).forEach((to, index) => {
    const from = requirePresent(path[index], "cornice point");
    const [across, up] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(across, up);
    const at = (along: number, below: number): WallPoint => [from[0] + (across * along + up * below) / long, from[1] + (up * along - across * below) / long];
    const addBand = (span: readonly [start: number, end: number], [top, thick, front]: readonly [top: number, thick: number, front: number]): void =>
      addStrut(kit, frame, material, { from: at(span[0], top + thick / 2), to: at(span[1], top + thick / 2), thick, back: 0, front });
    const crown = high * CROWN_SHARE;
    addBand([0, long], [0, crown, out]);
    addBand([0, long], [crown, high - crown, BOARD_OUT]);
    const count = Math.max(1, Math.round(long / spacing));
    for (let block = 0; block < count; block++) {
      const middle = ((block + 0.5) * long) / count;
      addBand([middle - BLOCK.wide / 2, middle + BLOCK.wide / 2], [crown, high * BLOCK.highShare, out * BLOCK.outShare]);
    }
  });
}
