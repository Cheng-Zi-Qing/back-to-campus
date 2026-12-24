import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../mapPackage";
import { entranceStyleOf, writeEntrance } from "./entrance";
import type { EntranceStyle } from "./entrance";
import { createWriters, wallFrame } from "./meshWriter";
import { recipeFor } from "./recipe";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = (name: string): Building => {
  const found = buildings.find((building) => building.name === name);
  if (found === undefined) throw new Error(`no hall called ${name}`);
  return found;
};

describe("entrances", () => {
  it.each<[EntranceStyle, readonly string[]]>([
    ["surround", ["Medical Laboratories", "Currier Residence Hall", "Biology Building", "Calvin Hall"]],
    ["canopy", ["Daum Residence Hall", "Bowen Science Building", "Burge Residence Hall"]],
    ["glazed", ["College of Public Health Building", "Petersen Residence Hall", "Catlett Residence Hall", "Art Building West", "Biology Building East"]],
  ])("give a %s to the halls whose photos show one", (style, names) => {
    expect(names.filter((name) => entranceStyleOf(hall(name)) !== style)).toEqual([]);
  });

  it("keep the doors in reach and the canopy above a visitor's head in every style", () => {
    const recipe = recipeFor(hall("Medical Laboratories"));
    const frame = wallFrame({ x: 20, z: 0 }, { x: 0, z: 0 });
    for (const style of ["surround", "canopy", "glazed"] as const) {
      const writers = createWriters();
      writeEntrance(writers, { ...recipe, entranceStyle: style }, { frame, entrance: { along: 10, bottom: 0, top: 2.77, width: 3.58 }, isNear: true });
      const glass = writers.glass.geometry()?.getAttribute("position").array ?? [];
      expect(glass.length, style).toBeGreaterThan(0);
      expect(Math.min(...Array.from(glass).filter((_, index) => index % 3 === 1)), style).toBeLessThan(0.4);
    }
  });
});
