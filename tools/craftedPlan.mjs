import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readSchool, startLoader } from "./craftedParts.mjs";

const LETTERS_OF_VERSION = 12;

export function indoorFaults(whole, planned) {
  const unlike = whole.bytes.reduce((count, cell, index) => count + (cell === planned.bytes[index] ? 0 : 1), 0);
  return unlike === 0 ? [] : [`${unlike} square meters are inside a building for the whole campus and outside for crafted.json, or the reverse: grass would grow indoors`];
}

export async function craftedPlanOf(schoolId) {
  const home = `schools/${schoolId}/landmarks`;
  if (!existsSync(`${home}/nearStart.ts`)) return undefined;
  const server = await startLoader();
  const load = (file) => server.ssrLoadModule(file);
  try {
    const { landmarks } = await load(`/${home}/index.ts`);
    const { readCraftedPlan, writeCraftedPlan } = await load("/src/app/craftedPlan.ts");
    const { createVolumes, indoorCells } = await load("/src/world/buildings/volumes.ts");
    const { map } = readSchool(schoolId);
    const text = writeCraftedPlan(landmarks);
    const indoorsOf = ({ walls, withOwnWalls }) => indoorCells(createVolumes(map.buildings, { walls, withOwnWalls, roofAt: () => 0 }), map.areaMeters);
    const faults = indoorFaults(indoorsOf(landmarks), indoorsOf(readCraftedPlan(JSON.parse(text))));
    return { text, faults, version: createHash("sha256").update(text).digest("hex").slice(0, LETTERS_OF_VERSION) };
  } finally {
    await server.close();
  }
}
