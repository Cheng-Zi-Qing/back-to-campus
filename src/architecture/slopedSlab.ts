import { ExtrudeGeometry, Matrix4, Shape } from "three";
import type { Deck } from "../world/bridges";
import type { FacadeMaterial, Kit, Plot } from "./facade";

export type SlopedSlab = Plot & Readonly<{ tops: readonly [north: number, south: number]; foot: number }>;

export function addSlopedSlab(kit: Kit, material: FacadeMaterial, { x: [west, east], z: [north, south], tops: [high, low], foot }: SlopedSlab): void {
  const side = new Shape().moveTo(-north, foot).lineTo(-south, foot).lineTo(-south, low).lineTo(-north, high).lineTo(-north, foot);
  kit.add(material, new ExtrudeGeometry(side, { depth: east - west, bevelEnabled: false }), new Matrix4().makeRotationY(Math.PI / 2).setPosition(west, 0, 0));
}

export function slabDeck({ x: [west, east], z: [north, south], tops: [high, low] }: SlopedSlab): Deck {
  const isFlatAndWide = high === low && east - west > south - north;
  if (isFlatAndWide) return { kind: "path", width: south - north, points: [west, east].map((x) => ({ x, y: high, z: (north + south) / 2 })) };
  return { kind: "path", width: east - west, points: [{ x: (west + east) / 2, y: high, z: north }, { x: (west + east) / 2, y: low, z: south }] };
}
