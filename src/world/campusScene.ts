import { Group, SRGBColorSpace } from "three";
import type { Object3D, Scene, Texture } from "three";
import { breathe } from "../app/breathe";
import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { createCrowd } from "../architecture/crowd";
import type { Crowd } from "../architecture/crowd";
import { createRubbleTextures } from "../architecture/rubble";
import { createGlassMirror } from "../architecture/glassMirror";
import { createWindowLights } from "../architecture/windowLights";
import { surveySurroundings } from "./mirroredSurroundings";
import type { WindowLights } from "../architecture/windowLights";
import { pictureSoon } from "../assets/loadPicture";
import { loadSurface } from "../assets/materials/loadSurface";
import { tiledMaterial } from "../assets/materials/tiledMaterial";
import { coverWithGround } from "../architecture/groundCover";
import { dressIn } from "../look/dressing";
import type { Look } from "../look/look";
import type { RandomStreams } from "../random";
import { createBuildings } from "./buildings/createBuildings";
import type { Buildings } from "./buildings/createBuildings";
import { createRoofs } from "./buildings/flatRoofs";
import { indoorCells } from "./buildings/volumes";
import type { CampusPlan } from "./campusPlan";
import { createBridges } from "./createBridges";
import { createFloodlights } from "./floodlights";
import type { Floodlights } from "./floodlights";
import { createGround } from "./ground";
import type { Ground } from "./ground";
import { createGrowth } from "./growth";
import type { Growth, Piece } from "./growth";
import { lampFooting } from "./lampFooting";
import { plantFooting } from "./plantFooting";
import { createLamps } from "./lamps";
import type { Lamps } from "./lamps";
import type { MapPackage } from "./mapPackage";
import { mirrorOnlyWhenSeen } from "./mirror";
import { clipMirrorAtWater } from "./mirrorDepth";
import { belongsTo, partOf, piecesOf } from "./parts";
import { createPlanner } from "./planner";
import type { Planner } from "./planner";
import { createQuays } from "./quays";
import { createRetainingWalls } from "./retainingWalls";
import { createShoreRocks } from "./shoreRocks";
import { createSigns } from "./signs/createSigns";
import type { Signs } from "./signs/createSigns";
import { createShopNames } from "./signs/shopNames";
import { createStairs, planStairs } from "./stairs";
import { createStreets } from "./streets/createStreets";
import { planThinParts } from "./thickFirst";
import { createTrees } from "./trees";
import type { LeafLight } from "./trees";
import { createWaterSurface } from "./water";
import type { WaterSurface } from "./water";

const AERIAL_ANISOTROPY = 16;

type Source = Readonly<{ map: MapPackage; plan: CampusPlan; crafted: SchoolLandmarks; streamOf: RandomStreams; leafLight: LeafLight }>;
type Site = Readonly<{ scene: Scene; look: () => Look; settle: (thing: Object3D) => void; hasCrowd: boolean }>;
type Raised = Readonly<{ aerial: Texture; ground: Ground; buildings: Buildings; trees: Group; planner: Planner; lamps: Lamps; signs: Signs; shopNames: Signs; floodlights: Floodlights; windowLights: WindowLights }>;
export type Campus = Raised & Readonly<{ water: WaterSurface; crowd: Crowd | undefined; growth: Growth; grown: Group; builtOnce: readonly Object3D[]; plantTrees: (look: Look) => Promise<Group> }>;

export async function raiseCampus(source: Source, { scene, look, settle, hasCrowd }: Site): Promise<Campus> {
  const { plan, crafted, streamOf, leafLight } = source;
  const plantTrees = (wanted: Look): Promise<Group> => createTrees(plan.planted, { look: wanted, terrain: plantFooting(plan.filled, crafted.decks), streamOf, leafLight });
  const landmarkPieces = await crafted.create(plan.summary.buildings, plan.terrain, streamOf);
  await breathe();
  const raised = await raiseParts(source, () => plantTrees(look()));
  await breathe();
  const { ground, buildings, trees, lamps, signs, shopNames, floodlights } = raised;
  const water = createWaterSurface(plan.summary, { terrain: plan.terrain, surfaces: ground.surfaces }, streamOf("river"));
  const builtOnce = await buildOnce(source, raised);
  builtOnce.forEach(settle);
  scene.add(...builtOnce, ground.blades.mesh, trees, lamps.group, signs.group, shopNames.group);
  const grown = new Group();
  scene.add(grown, water.mesh, floodlights.group);
  const crowd = hasCrowd && crafted.crowd !== undefined ? createCrowd(crafted.crowd(), streamOf("crowd")) : undefined;
  if (crowd !== undefined) scene.add(crowd.mesh);
  await breathe();
  const growth = growing(source, { raised, landmarkPieces, grown, look, settle });
  clipMirrorAtWater(water.mesh, plan.summary.waterLevel);
  mirrorOnlyWhenSeen(water.mesh);
  for (const [part, thing] of [["terrain", ground.group], ["grass", ground.blades.mesh], ["trees", trees], ["plain buildings", buildings.group], ["water", water.mesh]] as const) belongsTo(part, thing);
  for (const thing of [...builtOnce, lamps.group, signs.group, shopNames.group, floodlights.group]) if (partOf(thing) === undefined) belongsTo("small things", thing);
  return { ...raised, water, crowd, growth, grown, builtOnce, plantTrees };
}

async function raiseParts({ map, plan, crafted, streamOf }: Source, plantFirstTrees: () => Promise<Group>): Promise<Raised> {
  const { summary, terrain, filled, roofs } = plan;
  const ordinary = summary.buildings.filter(({ isLandmark }) => !isLandmark);
  const aerial = Object.assign(pictureSoon(map.aerialUrl), { colorSpace: SRGBColorSpace, anisotropy: AERIAL_ANISOTROPY });
  const windowLights = createWindowLights(createGlassMirror(surveySurroundings(summary, terrain), { picture: aerial, area: summary.aerialMeters }));
  await breathe();
  const small = {
    lamps: createLamps(plan.lampSpots, lampFooting(terrain, plan.walkWorld.surfaceAt)),
    signs: createSigns(plan.signSpots, summary.signColors, filled.heightAt),
    shopNames: createShopNames(ordinary, terrain.heightAt),
    floodlights: createFloodlights(crafted.floodlights ?? []),
  };
  const ground = await createGround(map, { terrain, aerial, indoors: indoorCells(plan.volumes, summary.areaMeters) }, streamOf("ground"));
  await breathe();
  const buildings = await createBuildings(ordinary, { roofs, aerial, aerialMeters: summary.aerialMeters, terrain, windowLights }, streamOf("building surfaces"));
  await breathe();
  return { aerial, windowLights, ...small, ground, buildings, trees: await plantFirstTrees(), planner: createPlanner() };
}

async function buildOnce({ plan, crafted, streamOf }: Source, { aerial, ground, buildings, planner }: Raised): Promise<readonly Object3D[]> {
  const { summary, generated, terrain, roofs, decks } = plan;
  const { waterLevel } = summary;
  const { material, concrete } = ground;
  const halls = summary.buildings.filter(({ isLandmark, id }) => isLandmark && !crafted.withOwnRoof.has(id)).map((hall) => ({ ...hall, isRoofMeasured: false }));
  return [
    ground.group, buildings.group,
    createRoofs(halls, { roofs, aerial, aerialMeters: summary.aerialMeters }),
    createBridges(decks, { terrain, waterLevel, concrete }),
    createStairs(planStairs(generated, terrain.heightAt)),
    createQuays(summary.quays, { waterLevel, paving: material, concrete }),
    createRetainingWalls(summary.retainingWalls, { ground: material, concrete, stone: createRubbleTextures(streamOf("retaining wall stone")), brick: tiledMaterial(await loadSurface("mallBrick")) }),
    createShoreRocks(summary.rocks, { groundAt: terrain.heightAt, waterLevel, planner }, streamOf("shore rocks")),
  ];
}

type Growing = Readonly<{ raised: Raised; landmarkPieces: readonly Piece[]; grown: Group }> & Pick<Site, "look" | "settle">;

function growing({ plan }: Source, { raised, landmarkPieces, grown, look, settle }: Growing): Growth {
  const { ground, buildings, windowLights, floodlights, planner } = raised;
  const streets = createStreets(plan.summary, { terrain: plan.terrain, groundMaterial: ground.material, concrete: ground.concrete });
  return createGrowth([...piecesOf("crafted buildings", landmarkPieces), ...buildings.pieces, ...piecesOf("streets", streets)], { now: () => performance.now(), place: (built) => {
    for (const part of built) {
      coverWithGround(part, ground.material);
      settle(part);
      windowLights.addToBuildings(part);
      floodlights.addLamps(part);
      dressIn(look(), part);
      grown.add(part);
      planThinParts(part, planner);
      part.updateMatrixWorld();
    }
  } });
}
