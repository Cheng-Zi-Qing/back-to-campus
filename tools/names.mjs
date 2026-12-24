import { readFileSync } from "node:fs";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { borrowedNames, unsourcedNames } from "./nameFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm names <school>");
const AROUND_PLACE_METERS = 120;
const STEP_METERS = 8;

const { map } = readSchool(schoolId);
const { places } = JSON.parse(readFileSync(`schools/${schoolId}/places.json`, "utf8"));
const grounds = map.grounds ?? [];
const server = await startLoader();
const [{ destinationsOf, nearestNamed }, { groundAt }, { distanceToRing }, { isInsideRing }] = await Promise.all(["/src/app/destinations.ts", "/src/world/grounds.ts", "/src/world/segments.ts", "/src/world/rings.ts"].map((path) => server.ssrLoadModule(path)));
const destinations = destinationsOf(map.places, map.buildings);
const named = destinations.filter(({ ring }) => ring !== undefined);
const metersTo = (ring, { x, z }) => (isInsideRing(ring, x, z) ? 0 : distanceToRing(ring, [x, z]));

const offsets = Array.from({ length: Math.floor((AROUND_PLACE_METERS * 2) / STEP_METERS) + 1 }, (_, index) => index * STEP_METERS - AROUND_PLACE_METERS);
const spots = new Map(map.places.flatMap((place) => offsets.flatMap((dx) => offsets.map((dz) => ({ x: Math.round((place.x + dx) / STEP_METERS) * STEP_METERS, z: Math.round((place.z + dz) / STEP_METERS) * STEP_METERS })))).map((spot) => [`${spot.x},${spot.z}`, spot]));
const labels = [...spots.values()].map((spot) => {
  const name = nearestNamed(destinations, spot, grounds)?.name;
  const own = named.filter((destination) => destination.name === name).map(({ ring }) => metersTo(ring, spot));
  return { ...spot, name, metersToBuilding: own.length > 0 ? Math.min(...own) : Infinity, isInGround: name !== undefined && groundAt(grounds, spot)?.name === name };
});
await server.close();
const borrowed = borrowedNames(labels);
const unsourced = unsourcedNames(places, { known: new Set([...map.buildings, ...grounds].map(({ name }) => name)) });
const total = borrowed.reduce((sum, { spots: count }) => sum + count, 0);
process.stdout.write(`${labels.length} spots around ${places.length} places looked at\n`);
if (total > 0) process.stdout.write(`  FAULT ${total} spots show the name of a building that is not beside them, for example:\n`);
for (const { name, spots: count, farthest } of borrowed.slice(0, 6)) process.stdout.write(`    ${name}: ${count} spots, at ${farthest.x},${farthest.z} it is ${Math.round(farthest.metersToBuilding)} m away\n`);
for (const name of unsourced) process.stdout.write(`  FAULT "${name}" is on no public map: use the real name, or write nameSource in places.json\n`);
process.stdout.write(total + unsourced.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = total + unsourced.length > 0 ? 1 : 0;
