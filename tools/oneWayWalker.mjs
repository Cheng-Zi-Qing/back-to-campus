import { bothWays, oneWayFaults } from "./oneWayFaults.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId, part, parts] = process.argv.slice(2);
if (!schoolId || !part || !parts) throw new Error("started by tools/walkways.mjs: <school> <part> <parts>");
const { map, crafted, body, terrain, isWalledAt, close } = await openCampus(schoolId);
const mine = bothWays({ lines: map.lines, decks: crafted.decks }).filter((_, index) => index % Number(parts) === Number(part));
const found = oneWayFaults({ body, groundAt: terrain.heightAt, isWalledAt, waterLevel: map.waterLevel }, mine);
await close();
process.send?.({ routes: mine.length, found });
