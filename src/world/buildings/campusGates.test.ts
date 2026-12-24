import { expect, it } from "vitest";
import terrainData from "../../../public/schools/ui/terrain.i16?inline";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { createHeightGrid } from "../heightGrid";
import type { MapSummary } from "../mapPackage";
import { planBuilding } from "./massing";
import type { WallSide } from "./massing";

const map = JSON.parse(rawMap) as MapSummary;
const terrain = createHeightGrid(map.areaMeters, new Int16Array(await (await fetch(terrainData)).arrayBuffer()));
const MOST_CLOSED = 0.1;

const hasGate = ({ rows }: WallSide): boolean => rows.some(({ openings }) => openings.some(({ kind }) => kind === "vehicleGate" || kind === "garageDoor"));
const arrivals = map.buildings.flatMap((building) => (building.gates ?? []).map((gate) => {
  const { masses } = planBuilding({ ...building, gates: [gate] }, terrain.heightAt);
  const tops = masses.map(({ bottom, top }) => `${bottom.toFixed(1)}-${top.toFixed(1)}`).join(" ");
  return { isOpen: masses.some(({ sides }) => sides.some(hasGate)), label: `${building.type} ${building.name ?? building.id} at ${gate.join()} ground ${terrain.heightAt(...gate).toFixed(1)} walls ${tops}` };
}));

it("lets a driveway that ends at a wall into almost every building", () => {
  const closed = arrivals.filter(({ isOpen }) => !isOpen).map(({ label }) => label);
  expect(arrivals.length).toBeGreaterThan(100);
  expect(closed.length / arrivals.length, closed.join("\n")).toBeLessThan(MOST_CLOSED);
});
