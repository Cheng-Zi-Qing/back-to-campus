import { expect, it } from "vitest";
import { clippedTo, sheetGeometry } from "./courtSurface";
import { drawnGround } from "./drapedBed";

const HILL = (x: number, z: number): number => 9 + 0.03 * x - 0.01 * z + 0.2 * Math.sin(x / 7);
const AREA = { west: -10, east: 100, north: -100, south: 100 };
const SHEET = { place: { x: 3, z: 5, turn: 0.7 }, size: { long: 24, wide: 12 }, heightAt: HILL, lift: 0.04 } as const;

it("lies everywhere the same little above the ground as it is drawn", () => {
  const position = sheetGeometry(SHEET).getAttribute("position");
  const groundAt = drawnGround(HILL);
  for (let corner = 0; corner < position.count; corner++) expect(position.getY(corner) - groundAt(position.getX(corner), position.getZ(corner))).toBeCloseTo(SHEET.lift, 4);
});

it("faces up", () => {
  const normal = sheetGeometry(SHEET).getAttribute("normal");
  for (let corner = 0; corner < normal.count; corner++) expect(normal.getY(corner)).toBeGreaterThan(0.9);
});

it("is shaded without a crease between the cells of the ground", () => {
  const sheet = sheetGeometry(SHEET);
  const [position, normal] = [sheet.getAttribute("position"), sheet.getAttribute("normal")];
  const seen = new Map<string, number>();
  for (let corner = 0; corner < position.count; corner++) {
    const spot = `${position.getX(corner).toFixed(3)},${position.getZ(corner).toFixed(3)}`;
    expect(normal.getX(corner)).toBeCloseTo(seen.get(spot) ?? normal.getX(corner), 4);
    seen.set(spot, normal.getX(corner));
  }
});

it("shows the picture once from edge to edge", () => {
  const uv = sheetGeometry(SHEET).getAttribute("uv");
  const [us, vs] = [0, 1].map((axis) => Array.from({ length: uv.count }, (_, corner) => uv.getComponent(corner, axis)));
  for (const values of [us ?? [], vs ?? []]) expect([Math.min(...values), Math.max(...values)]).toEqual([expect.closeTo(0, 5), expect.closeTo(1, 5)]);
});

it("shows the picture upright: its first row lies at the smallest across", () => {
  const position = sheetGeometry({ ...SHEET, place: { x: 0, z: 0, turn: 0 } }).getAttribute("position");
  const uv = sheetGeometry({ ...SHEET, place: { x: 0, z: 0, turn: 0 } }).getAttribute("uv");
  for (let corner = 0; corner < uv.count; corner++) expect(uv.getY(corner)).toBeCloseTo(0.5 - position.getZ(corner) / 12, 4);
});

it("ends where the map ends", () => {
  const ring = clippedTo(AREA, [{ x: -20, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 10 }, { x: -20, z: 10 }]);
  expect(Math.min(...ring.map(({ x }) => x))).toBe(-10);
  expect(Math.max(...ring.map(({ x }) => x))).toBe(20);
  expect(clippedTo(AREA, [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 5 }])).toHaveLength(3);
});
