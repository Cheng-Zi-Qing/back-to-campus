import { describe, expect, it } from "vitest";
import terrainData from "../../../public/schools/ui/terrain.i16?inline";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { createHeightGrid } from "../heightGrid";
import type { MapSummary } from "../mapPackage";
import { planBuilding } from "./massing";
import { wallFrame } from "./meshWriter";

const map = JSON.parse(rawMap) as MapSummary;
const terrain = createHeightGrid(map.areaMeters, new Int16Array(await (await fetch(terrainData)).arrayBuffer()));
const MOST_WITHOUT_DOOR = 0.02;
const WALL_TO_STEP = 1.6;

const homes = map.buildings.filter(({ type, isLandmark }) => !isLandmark && ["house", "apartment", "church"].includes(type)).map((building) => {
  const sides = planBuilding(building, terrain.heightAt).masses.flatMap((mass) => mass.sides);
  const doors = sides.flatMap(({ from, to, rows }) => rows.flatMap(({ openings }) => openings.flatMap(({ foot, left, right }) => {
    if (foot === undefined) return [];
    const [x, , z] = wallFrame(from, to).at((left + right) / 2, 0, WALL_TO_STEP);
    return [{ foot, ground: terrain.heightAt(x, z) }];
  })));
  return { name: building.name ?? String(building.id), doors };
});

const streetFronts = map.buildings.filter(({ type, isLandmark }) => !isLandmark && ["shop", "garage", "industrial"].includes(type)).map((building) => ({
  name: building.name ?? String(building.id),
  isOpen: planBuilding(building, terrain.heightAt).masses.flatMap(({ sides }) => sides).some(({ rows }) => rows.some(({ openings }) => openings.some(({ kind }) => kind !== "window"))),
}));

describe("front doors across the campus", () => {
  it("let customers into almost every shop", () => {
    const shops = map.buildings.filter(({ type, isLandmark }) => !isLandmark && type === "shop");
    const closed = shops.filter((shop) => !planBuilding(shop, terrain.heightAt).masses.some(({ sides }) => sides.some(({ rows }) => rows.some(({ openings }) => openings.some(({ kind }) => kind === "shopDoor")))));
    expect(closed.length / shops.length).toBeLessThan(MOST_WITHOUT_DOOR);
  });

  it("shop glass and garage doors are missing from almost none", () => {
    expect(streetFronts.filter(({ isOpen }) => !isOpen).length / streetFronts.length).toBeLessThan(MOST_WITHOUT_DOOR);
  });

  it("are missing from few homes", () => {
    expect(homes.filter(({ doors }) => doors.length === 0).length / homes.length).toBeLessThan(MOST_WITHOUT_DOOR);
  });

  it("have their lowest step on the ground and never open into the earth", () => {
    const wrong = homes.filter(({ doors }) => doors.some(({ foot, ground }) => foot.bottom < ground || Math.abs(foot.bottom - foot.drop - ground) > 0.01));
    expect(wrong.map(({ name }) => name)).toEqual([]);
  });
});
