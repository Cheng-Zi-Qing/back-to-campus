import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, Vector3 } from "three";
import { addBedShrubs } from "./bedShrub";
import type { BedShrub } from "./bedShrub";
import type { FacadeMaterial, Kit, Plot } from "./facade";

export type SlopingPlanter = Plot & Readonly<{ tops: readonly [north: number, south: number]; foot: number; wall: FacadeMaterial }>;
type Blossom = Readonly<{ x: number; y: number; z: number; size: number; material: FacadeMaterial }>;
const PER_SQUARE_METER = 760;
const MOUND = 0.2;
const RIM_LIFT = 0.06;
const SIZE = { least: 0.028, more: 0.018 } as const;
const LEAVES = { inset: 0.16, high: 0.0 } as const;
const CUSHION = { apart: 0.52, high: 0.24, spread: 0.36, leaf: 0.055, sunk: 0.08, inset: 0.045 } as const;
const PATCH = { long: 0.9, mixed: 0.22 } as const;
const PETALS = { count: 5, wide: 0.55, tilt: 1.1 } as const;
const SCATTER = { across: 12.9898, along: 78.233, size: 37.719, color: 4.581, lean: 21.713, turn: 9.137, rise: 57.31, patch: 3.917, spread: 43_758.5453 } as const;

export function addSlopingPlanter(kit: Kit, planter: SlopingPlanter): void {
  const { x: [west, east], z: [north, south], tops: [high, low], foot, wall } = planter;
  const { inset, high: leaves } = LEAVES;
  addWedge(kit, wall, { x: [west, east], z: [north, south], tops: [high, low], foot });
  addWedge(kit, "leafGreen", { x: [west + inset, east - inset], z: [north + inset, south - inset], tops: [high + leaves, low + leaves], foot: low });
  addBedShrubs(kit, cushionsOn(planter), { material: "leafGreen", leaf: CUSHION.leaf });
  const blossoms = blossomsOn(planter);
  for (const color of ["petalPink", "petalWhite"] as const) {
    const points = blossoms.flatMap((blossom, index) => (blossom.material === color ? petalsOf(blossom, index) : []));
    const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    kit.add(color, geometry);
  }
}

function cushionsOn({ x: [west, east], z: [north, south], tops: [high, low] }: SlopingPlanter): readonly BedShrub[] {
  const { apart, spread, sunk } = CUSHION;
  const [columns, rows] = [Math.max(1, Math.round((east - west) / apart)), Math.round((south - north) / apart)];
  return Array.from({ length: columns * rows }, (_, index) => {
    const along = CUSHION.inset + ((Math.floor(index / columns) + 0.5) / rows) * (1 - 2 * CUSHION.inset);
    return { x: west + ((index % columns) + 0.5) * ((east - west) / columns), y: high + along * (low - high) - sunk, z: north + along * (south - north), high: CUSHION.high * (0.8 + 0.4 * scattered(index, SCATTER.rise)), spread };
  });
}

function petalsOf({ x, y, z, size }: Blossom, index: number): readonly number[] {
  const leaning = (turn: number): number => (scattered(index, turn) - 0.5) * PETALS.tilt;
  const facing = new Vector3(leaning(SCATTER.lean), 1, leaning(SCATTER.turn)).normalize();
  const along = new Vector3(1, 0, 0).cross(facing).normalize();
  const aside = facing.clone().cross(along);
  const center = new Vector3(x, y, z);
  const rim = (angle: number): readonly number[] => center.clone().addScaledVector(along, Math.cos(angle) * size).addScaledVector(aside, Math.sin(angle) * size).toArray();
  return Array.from({ length: PETALS.count }, (_, petal) => (petal * 2 * Math.PI) / PETALS.count).flatMap((angle) => [...center.toArray(), ...rim(angle - PETALS.wide), ...rim(angle + PETALS.wide)]);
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
    const mound = MOUND * Math.sqrt(1 - (2 * across - 1) ** 2) * Math.min(1, 0.4 + 6 * Math.min(along, 1 - along));
    return {
      x: west + across * (east - west), y: high + along * (low - high) + mound + RIM_LIFT, z: north + along * (south - north),
      size: SIZE.least + SIZE.more * scattered(index, SCATTER.size), material: colorAt(along * (south - north), index),
    };
  });
}

function colorAt(meters: number, index: number): FacadeMaterial {
  const isWhitePatch = scattered(Math.floor(meters / PATCH.long), SCATTER.patch) > 0.55;
  return scattered(index, SCATTER.color) < PATCH.mixed ? (isWhitePatch ? "petalPink" : "petalWhite") : isWhitePatch ? "petalWhite" : "petalPink";
}

function scattered(index: number, turn: number): number {
  const wave = Math.sin((index + 1) * turn) * SCATTER.spread;
  return wave - Math.floor(wave);
}
