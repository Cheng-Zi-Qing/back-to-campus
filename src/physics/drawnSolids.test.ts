import { BoxGeometry, Matrix4 } from "three";
import { describe, expect, it } from "vitest";
import type { HeightGrid } from "../world/heightGrid";
import { createCampusBody } from "./campusBody";
import { drawnSolids } from "./drawnSolids";
import type { Drawn } from "./drawnSolids";
import { onListedDeck } from "./solids";

const TICK = 1 / 60;
const EAST = -Math.PI / 2;
const RISE = 0.15;
const TREAD = 0.3;
const flat: HeightGrid = { area: { west: -64, east: 64, north: -64, south: 64 }, heightAt: () => 0 };
const open = { groundAt: () => 0, isOnWalk: () => false, isListed: () => false };
const box = ([wide, high, deep]: readonly [number, number, number], [x, y, z]: readonly [number, number, number], name = "smoothStone"): Drawn => ({ name, geometry: new BoxGeometry(wide, high, deep), matrix: new Matrix4().makeTranslation(x, y + high / 2, z) });
const stairs = Array.from({ length: 8 }, (_, step) => box([4 - step * TREAD, RISE, 3], [2 + (step * TREAD) / 2, step * RISE, 0]));

async function walkEastInto(drawn: readonly Drawn[], seconds: number, isLate = false) {
  const body = await createCampusBody({ terrain: flat, solids: [], waterLevel: -100 });
  const learn = (): void => body.learn?.(drawn.flatMap((part) => drawnSolids(part, open)));
  if (!isLate) learn();
  let here = body.place({ x: -2, y: 0, z: 0 });
  if (isLate) learn();
  for (let tick = 0; tick < seconds / TICK; tick++) here = body.step({ forward: 1, right: 0, heading: EAST, isRunning: false, isJumping: false, seconds: TICK });
  return here;
}

describe("what is drawn is felt", () => {
  it.each([["before one comes", false], ["while one stands beside it", true]])("carries feet up drawn stairs, built %s", async (_, isLate) => {
    const here = await walkEastInto(stairs, 3, isLate);
    expect(here.y).toBeCloseTo(8 * RISE, 1);
  });

  it("stops one at a block too high to step on", async () => {
    expect((await walkEastInto([box([2, 1.2, 3], [2, 0, 0])], 4)).x).toBeLessThan(1);
  });

  it("lets one through leaves", async () => {
    expect((await walkEastInto([box([2, 1.2, 3], [2, 0, 0], "leafGreen")], 4)).x).toBeGreaterThan(3);
  });

  it("leaves a way to the building that listed it", () => {
    const listed = { ...open, isListed: onListedDeck([{ kind: "path", width: 2, points: [{ x: -5, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }] }]) };
    expect(drawnSolids(box([0.3, 1, 1], [0, 0, 0]), listed)).toEqual([]);
    expect(drawnSolids(box([0.3, 1, 1], [0, 0, 4]), listed)).not.toEqual([]);
  });

  it("feels nothing high overhead, and leaves mapped walks open", () => {
    expect(drawnSolids(box([4, 0.3, 4], [0, 4, 0]), open)).toEqual([]);
    const crossing = { ...open, isOnWalk: () => true };
    expect(drawnSolids(box([0.1, 1.5, 0.1], [0, 0, 0]), crossing).every(({ corners }) => corners.filter((_, at) => at % 3 === 1).every((y) => y === corners[1]))).toBe(true);
  });
});
