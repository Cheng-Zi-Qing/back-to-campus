import { BoxGeometry, BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import { ALWAYS_LIT, roomOf, withRooms } from "./windowRooms";

const pane = (width: number, height: number, [x, y, z]: readonly [number, number, number]): BufferGeometry => new BoxGeometry(width, height, 0.03).translate(x, y, z);
const roomsOf = (geometry: BufferGeometry, from: number, count: number): string[] => {
  const uv = geometry.getAttribute("uv");
  return [...new Set(Array.from({ length: count }, (_, index) => `${Math.floor(uv.getX(from + index))},${Math.floor(uv.getY(from + index))}`))];
};
const FRONT_FACE = 16;

describe("rooms behind the windows", () => {
  it("keeps one window in one room", () => {
    expect(roomsOf(withRooms(pane(1.4, 2, [5, 3, 0])), FRONT_FACE, 4)).toHaveLength(1);
  });

  it("puts neighbouring windows and floors in different rooms", () => {
    const merged = withRooms(requirePresent(mergeGeometries([pane(1.4, 2, [5, 3, 0]), pane(1.4, 2, [7.5, 3, 0]), pane(1.4, 2, [5, 6.6, 0])]), "merged panes"));
    expect(new Set([0, 24, 48].flatMap((start) => roomsOf(merged, start + FRONT_FACE, 4))).size).toBe(3);
  });

  it("divides a long glass wall into rooms", () => {
    expect(roomsOf(withRooms(pane(30, 12, [0, 6, 0])), FRONT_FACE, 4).length).toBeGreaterThan(1);
    const uv = withRooms(pane(30, 12, [0, 6, 0])).getAttribute("uv");
    const across = Array.from({ length: 4 }, (_, index) => uv.getX(FRONT_FACE + index));
    expect(Math.max(...across) - Math.min(...across)).toBeGreaterThan(5);
  });

  it("gives the same window the same room every time, and never the room that is always lit", () => {
    const spots = Array.from({ length: 200 }, (_, index) => roomOf([index * 7.3 - 900, index * 0.7 - 20, 500 - index * 11.9]));
    expect(roomOf([3, 4, 5])).toEqual(roomOf([3, 4, 5]));
    expect(spots.every(([column]) => column >= 0)).toBe(true);
    expect(ALWAYS_LIT[0]).toBeLessThan(0);
    expect(new Set(spots.map(String)).size).toBeGreaterThan(190);
  });

  it("leaves the geometry it was given alone", () => {
    const given = pane(1.4, 2, [5, 3, 0]);
    const before = [...given.getAttribute("uv").array];
    withRooms(given);
    expect([...given.getAttribute("uv").array]).toEqual(before);
  });
});
