import { CylinderGeometry } from "three";
import type { Kit } from "./facade";

export type TubeLamp = Readonly<{ x: number; z: number; ground: number; high: number }>;
const TUBE = { radius: 0.115, sides: 16, sunk: 0.2 } as const;
const PLATE = { radius: 0.15, high: 0.05 } as const;
const GLOW = { from: 0.44, to: 0.94, radius: 0.105 } as const;
const CHANNEL = { radius: 0.02, ribs: 4 } as const;

export function addTubeLamp(kit: Kit, { x, z, ground, high }: TubeLamp): void {
  const [glowFrom, glowTo] = [ground + high * GLOW.from, ground + high * GLOW.to];
  const cylinder = (radius: number, bottom: number, top: number, sides: number = TUBE.sides): CylinderGeometry =>
    new CylinderGeometry(radius, radius, top - bottom, sides).translate(x, (bottom + top) / 2, z);
  kit.add("steel", cylinder(PLATE.radius, ground - TUBE.sunk, ground + PLATE.high));
  kit.add("steel", cylinder(TUBE.radius, ground, glowFrom));
  kit.add("opalGlobe", cylinder(GLOW.radius, glowFrom, glowTo));
  kit.add("steel", cylinder(TUBE.radius, glowTo, ground + high));
  for (let rib = 0; rib < CHANNEL.ribs; rib++) {
    const turn = ((rib + 0.5) * 2 * Math.PI) / CHANNEL.ribs;
    kit.add("steel", cylinder(CHANNEL.radius, glowFrom, glowTo, 6).translate(TUBE.radius * Math.cos(turn), 0, TUBE.radius * Math.sin(turn)));
  }
}
