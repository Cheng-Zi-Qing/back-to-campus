import { MathUtils } from "three";

export type Wash = Readonly<{ strength: number; radius: number }>;

export const WASH_REACH = 14;
const FADES_OVER = 5.5;
const STRONGEST = 1.25;
const SPREAD = { atWings: 0.75, perMeter: 0.3 } as const;

export function washBelow({ height, power }: Readonly<{ height: number; power: number }>): Wash {
  const above = Math.max(0, height);
  const reached = 1 - MathUtils.smoothstep(above, WASH_REACH * 0.55, WASH_REACH);
  return { strength: Math.min(STRONGEST, Math.max(0, power) * Math.exp(-above / FADES_OVER) * reached), radius: SPREAD.atWings + SPREAD.perMeter * above };
}
