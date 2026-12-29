import { readFileSync } from "node:fs";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { treadsOf } from "./physicsFaults.mjs";
import { stretchesTo, walksFrom } from "./walkRoutes.mjs";
import { wallsOnTheGround, wallsReaching } from "./raisedBlocks.mjs";

const EDGE_OF_MAP = 5;
const BESIDE = 1.2;
const THINNEST_ROOM = 2;
const SAMPLE = 0.25;
const THROUGH = 0.75;

const flyerOf = (body) => {
  let here;
  return {
    spot: () => here,
    goTo: (spot) => { here = body.place(spot); },
    step: ({ isJumping = false, ...input }) => (here = body.step({ ...input, isJumping, transforms: body.movement().way !== "hawk" })),
  };
};

export async function openCampus(schoolId) {
  const server = await startLoader();
  const load = (path) => server.ssrLoadModule(`/src/${path}.ts`);
  const { loadLandmarks } = await load("app/schoolLandmarks");
  const { destinationsOf } = await load("app/destinations");
  const { openCampusWalk } = await load("walk/openCampusWalk");
  const { isInsideRing } = await load("world/rings");
  const { distanceToRing, distanceToPath } = await load("world/segments");
  const { createVolumes } = await load("world/buildings/volumes");
  const { createHeightGrid } = await load("world/heightGrid");
  const { map, terrain: heights } = readSchool(schoolId);
  const crafted = await loadLandmarks(schoolId);
  const scan = readFileSync(`public/schools/${schoolId}/roofs.i16`);
  const roofs = createHeightGrid(map.areaMeters, new Int16Array(scan.buffer, scan.byteOffset, scan.length / 2));
  const { topAt } = createVolumes(map.buildings, { ...crafted, roofAt: roofs.heightAt });
  const walk = await openCampusWalk(map, { heights, crafted, topAt });
  const { decks, terrain } = walk;
  const walls = wallsOnTheGround(walk.walls, { rails: crafted.rails ?? [], heightAt: terrain.heightAt });
  const { drawnSolids } = await load("physics/drawnSolids");
  const { onListedDeck, onMappedWalk } = await load("physics/solids");
  const around = { groundAt: terrain.heightAt, isOnWalk: onMappedWalk(map), isListed: onListedDeck(crafted.decks) };
  const { built } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, terrain.heightAt);
  const drawn = built.flatMap(({ parts }) => (parts === undefined ? [] : [...parts].flatMap(([name, geometry]) => drawnSolids({ name, geometry }, around))));
  walk.body.learn(drawn);
  const treads = () => drawn.flatMap((shape) => treadsOf(shape, terrain.heightAt));
  const flyer = flyerOf(walk.body);
  const { west, east, north, south } = map.areaMeters;
  const isInside = ({ x, z }) => x > west + EDGE_OF_MAP && x < east - EDGE_OF_MAP && z > north + EDGE_OF_MAP && z < south - EDGE_OF_MAP;
  const isWalled = (x, z) => walls.some((ring) => isInsideRing(ring, x, z));
  const boxes = walls.map((ring) => ({ ring, west: Math.min(...ring.map(([x]) => x)), east: Math.max(...ring.map(([x]) => x)), north: Math.min(...ring.map(([, z]) => z)), south: Math.max(...ring.map(([, z]) => z)) }));
  const wallsOver = (x, z) => boxes.filter((box) => x >= box.west && x <= box.east && z >= box.north && z <= box.south && isInsideRing(box.ring, x, z)).map(({ ring }) => ring);
  const isWalledAt = ({ x, y, z }) => wallsReaching(wallsOver(x, z), { rails: crafted.rails ?? [], height: y }).length > 0;
  const rooms = walls.filter((ring) => Math.min(...ring.map(([x, z], index) => Math.hypot(x - ring[(index + 1) % ring.length][0], z - ring[(index + 1) % ring.length][1]))) > THINNEST_ROOM);
  const isIndoors = ([x, z]) => rooms.some((ring) => isInsideRing(ring, x, z)) || (isWalled(x, z) && map.buildings.some(({ ring }) => isInsideRing(ring, x, z)));

  const isWithin = ({ ring }, { x, z }) => isInsideRing(ring, x, z) && isIndoors([x, z]);

  function routes() {
    const start = crafted.start ?? map.places[0] ?? { x: 0, z: 0 };
    const targets = destinationsOf(map.places, map.buildings).filter(({ middle }) => isInside(middle)).map(({ name, middle }) => ({ name, spot: [middle.x, middle.z] }));
    const { stretches, cutOff } = stretchesTo(targets, walksFrom([start.x, start.z], map.lines));
    return { targets, cutOff, outdoors: stretches.filter(({ from, to }) => !isIndoors(from) && !isIndoors(to)) };
  }

  function buildingAcross({ x, z }, [toX, toZ]) {
    const long = Math.hypot(toX - x, toZ - z);
    const spots = Array.from({ length: Math.floor(long / SAMPLE) }, (_, step) => (step * SAMPLE) / long).map((share) => [x + (toX - x) * share, z + (toZ - z) * share]);
    const within = spots.filter(isIndoors);
    if (within.length * SAMPLE < THROUGH) return undefined;
    return map.buildings.find(({ ring }) => within.some(([atX, atZ]) => isInsideRing(ring, atX, atZ)))?.name ?? "a building";
  }

  function describe({ x, z }) {
    const spot = [x, z];
    const beside = walls.filter((ring) => distanceToRing(ring, spot) < BESIDE);
    const under = decks.filter(({ points, width }) => distanceToPath(points.map((point) => [point.x, point.z]), spot) < width / 2 + BESIDE);
    const building = map.buildings.find(({ ring }) => distanceToRing(ring, spot) < BESIDE);
    return [`ground ${terrain.heightAt(x, z).toFixed(1)}`, `${beside.length} walls`, `${under.length} decks`, ...(building?.name ? [building.name] : [])].join(", ");
  }

  const { createMovement, wheelsOf } = await server.ssrLoadModule("/src/figure/movement.ts");
  return { map, crafted, topAt, treads, createMovement, wheelsOf, isInside, isWalled, isWalledAt, routes, describe, buildingAcross, isWithin, flyer, ...walk, close: () => server.close() };
}
