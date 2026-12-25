import { ExtrudeGeometry, Matrix4, OctahedronGeometry, Shape } from "three";
import type { FacadeMaterial, Kit, Plot } from "./facade";

export type SlopingPlanter = Plot & Readonly<{ tops: readonly [north: number, south: number]; foot: number; wall: FacadeMaterial }>;
type Blossom = Readonly<{ x: number; y: number; z: number; size: number; material: FacadeMaterial }>;
const PER_SQUARE_METER = 90;
const MOUND = 0.42;
const SIZE = { least: 0.055, more: 0.045 } as const;
const LEAVES = { inset: 0.12, high: 0.07 } as const;
const SCATTER = { across: 12.9898, along: 78.233, size: 37.719, color: 4.581, spread: 43_758.5453 } as const;
const COLORS: readonly FacadeMaterial[] = ["petalPink", "petalWhite", "petalPink", "leafGreen", "petalPink", "petalWhite", "leafGreen"];

export function addSlopingPlanter(kit: Kit, planter: SlopingPlanter): void {
  const { x: [west, east], z: [north, south], tops: [high, low], foot, wall } = planter;
  const { inset, high: leaves } = LEAVES;
  addWedge(kit, wall, { x: [west, east], z: [north, south], tops: [high, low], foot });
  addWedge(kit, "leafGreen", { x: [west + inset, east - inset], z: [north + inset, south - inset], tops: [high + leaves, low + leaves], foot: low });
  for (const { x, y, z, size, material } of blossomsOn(planter)) kit.add(material, new OctahedronGeometry(size, 0).translate(x, y, z));
}

export function addWedge(kit: Kit, material: FacadeMaterial, { x: [west, east], z: [north, south], tops: [high, low], foot }: Omit<SlopingPlanter, "wall">): void {
  const side = new Shape();
  side.moveTo(-north, foot).lineTo(-south, foot).lineTo(-south, low).lineTo(-north, high).closePath();
  kit.add(material, new ExtrudeGeometry(side, { depth: east - west, bevelEnabled: false }), new Matrix4().makeRotationY(Math.PI / 2).setPosition(west, 0, 0));
}

export function blossomsOn({ x: [west, east], z: [north, south], tops: [high, low] }: SlopingPlanter): readonly Blossom[] {
  const count = Math.round((east - west) * (south - north) * PER_SQUARE_METER);
  return Array.from({ length: count }, (_, index) => {
    const [across, along] = [scattered(index, SCATTER.across), scattered(index, SCATTER.along)];
    const mound = MOUND * Math.sqrt(1 - (2 * across - 1) ** 2);
    return {
      x: west + across * (east - west), y: high + along * (low - high) + mound, z: north + along * (south - north),
      size: SIZE.least + SIZE.more * scattered(index, SCATTER.size), material: COLORS[Math.floor(scattered(index, SCATTER.color) * COLORS.length)] ?? "petalPink",
    };
  });
}

function scattered(index: number, turn: number): number {
  const wave = Math.sin((index + 1) * turn) * SCATTER.spread;
  return wave - Math.floor(wave);
}
