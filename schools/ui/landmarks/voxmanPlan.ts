import type { Plot } from "../../../src/architecture/facade";

export const PANEL_ROW = 1.46875;
export const SKIN = "terracottaPanel";
export const FOOT = -8;
export const STUDIOS = { plot: { x: [94, 109.3], z: [397.4, 475.8] }, bottom: 8 * PANEL_ROW, top: 16 * PANEL_ROW } as const satisfies Readonly<{ plot: Plot; bottom: number; top: number }>;
export const CONCERT_HALL = { plot: { x: [49.92, 94], z: [393.8, 416] }, top: 19.4, soffit: -0.5 } as const satisfies Readonly<{ plot: Plot; top: number; soffit: number }>;
export const BULGE = { start: { x: 109.3, z: 421 }, nose: { x: 111.92, z: 444.24 }, end: { x: 110.54, z: 453.06 }, back: { x: 109.3, z: 453 }, bottom: 2.35 } as const;
export const GROUND_FLOOR = -1.72;
