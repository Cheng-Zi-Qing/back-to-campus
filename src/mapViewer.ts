import { Color, FloatType, Group, HalfFloatType, MathUtils, NeutralToneMapping, PerspectiveCamera, Scene, NoColorSpace, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from "three";
import type { Object3D } from "three";
import type { Sight } from "./inspect/sightlines";
import { createCornerShading } from "./look/cornerShading";
import { createDrawnGrade } from "./look/drawnGrade";
import { dressIn } from "./look/dressing";
import { allowDrawnShading } from "./look/drawnShading";
import { loadSkyPicture } from "./atmosphere/skyPanorama";
import { createDrawnSky, PAINTED_CLOUDS_URL } from "./look/drawnSky";
import type { DrawnSky } from "./look/drawnSky";
import { addressInLook, lookFrom, otherLook } from "./look/look";
import type { Look } from "./look/look";
import { dealLookCards } from "./look/lookCards";
import { washInto } from "./look/wash";
import { createGrowth } from "./world/growth";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { blocksWalkers } from "./world/buildings/raised";
import { createVolumes, indoorCells } from "./world/buildings/volumes";
import { createWindowLights } from "./architecture/windowLights";
import { createAtmosphere } from "./atmosphere/atmosphere";
import { breezeAt, veerAt } from "./atmosphere/breeze";
import { WEATHER, weatherOf } from "./atmosphere/weather";
import type { TimeOfDay } from "./atmosphere/weather";
import { breathe } from "./app/breathe";
import { compileAhead, warmUp } from "./look/warmUp";
import { createCampusSound } from "./sound/campusSound";
import { createSunShafts } from "./atmosphere/sunShafts";
import { requirePresent } from "./invariant";
import { createRandomStreams } from "./random";
import { createRenderer } from "./renderer";
import { settleByDistance, teachLayerDepth } from "./architecture/layerDepth";
import { isKeyOf, KEYS } from "./app/keys";
import { clampPitch } from "./walk/flyer";
import { createTravel } from "./walk/travel";
import type { WalkerPosition } from "./walk/walker";
import { DEPTH } from "./architecture/stackedDepth";
import { outsideOwned, readDecks } from "./world/bridges";
import { createBridges } from "./world/createBridges";
import { createBuildings } from "./world/buildings/createBuildings";
import { createRoofs } from "./world/buildings/flatRoofs";
import { lampFooting } from "./world/lampFooting";
import { createFloodlights } from "./world/floodlights";
import { createGround } from "./world/ground";
import { createHeightGrid } from "./world/heightGrid";
import { createLamps } from "./world/lamps";
import { loadMapPackage, MapMissingError, picturesOf } from "./world/mapPackage";
import type { Place } from "./world/mapPackage";
import { pictureSoon, picturesArrived, sharpen } from "./assets/loadPicture";
import { createSpeaker, translatePage } from "./app/language";
import { countVisit } from "./app/visits";
import { createLoadingNote } from "./app/loadingNote";
import { createAtlas } from "./app/atlas";
import { createCampusDrawing } from "./app/campusDrawing";
import type { CampusDrawing } from "./app/campusDrawing";
import { destinationsOf, facing, nearestFree, nearestNamed, spotBeforeSign } from "./app/destinations";
import type { Destination, Spot } from "./app/destinations";
import { goldBuildings } from "./app/goldBuildings";
import { MAP_STYLES } from "./app/mapStyle";
import { createCamera } from "./app/photo";
import { createMinimap } from "./app/minimap";
import { cheerAt, crowdAt } from "./app/dream";
import { closeEyes, shouldOpen } from "./app/opening";
import type { Opening } from "./app/opening";
import { createCrowd } from "./architecture/crowd";
import { loadLandmarks, schoolIdFrom } from "./app/schoolLandmarks";
import { frontDoorOf } from "./world/buildings/frontDoor";
import { createSigns } from "./world/signs/createSigns";
import { createShopNames } from "./world/signs/shopNames";
import { placeSigns } from "./world/signs/placeSigns";
import { createQuays } from "./world/quays";
import { createRetainingWalls, withFilledGround } from "./world/retainingWalls";
import { askForFirstPictures, askForSky } from "./assets/firstPictures";
import { loadSurface } from "./assets/materials/loadSurface";
import { loadLeafPhotos } from "./assets/trees/leafTextures";
import { tiledMaterial } from "./assets/materials/tiledMaterial";
import { createRubbleTextures } from "./architecture/rubble";
import { loadMemories, withMemories } from "./world/memories";
import { createShoreRocks } from "./world/shoreRocks";
import { gatherAlike } from "./world/gathered";
import type { Gathering } from "./world/gathered";
import { mirrorOnlyWhenSeen } from "./world/mirror";
import { belongsTo, partOf, piecesOf } from "./world/parts";
import { createPlanner } from "./world/planner";
import { planThinParts } from "./world/thickFirst";
import { createStairs, planStairs } from "./world/stairs";
import { createStreets } from "./world/streets/createStreets";
import { campusWalkWorld } from "./world/campusGround";
import { workAhead } from "./world/workAhead";
import { createTrees } from "./world/trees";
import { clearOfBridges } from "./world/treesBesideBridges";
import { createWaterSurface } from "./world/water";
import "./style.css";

const AERIAL_ANISOTROPY = 16;
const FIRST_VIEW_METERS = 120;
const GROWTH_MS_PER_FRAME = 30;
const GROWTH_MS_WHILE_DREAMING = 4;
const EYE_HEIGHT = 1.7;
const FIELD_OF_VIEW = 58;
const LOOK_SPEED = 0.0032;
const MAX_FRAME_SECONDS = 0.05;
const MAX_DREAM_FRAME_SECONDS = 0.25;

const schoolId = schoolIdFrom(window.location.search);
let look = lookFrom(window.location.search);
const speaker = createSpeaker(window.localStorage);
const lookButton = requirePresent(document.querySelector<HTMLElement>("#look"), "#look element");
function showLook(): void {
  document.body.dataset["look"] = look;
  dealLookCards(lookButton, { look, schoolId });
  lookButton.dataset["sayLabel"] = look === "drawn" ? "realLook" : "drawnLook";
  translatePage(document, speaker);
}
showLook();
speaker.onChange(() => translatePage(document, speaker));
const languageButton = requirePresent(document.querySelector<HTMLElement>("#language"), "#language element");
languageButton.addEventListener("click", () => {
  languageButton.blur();
  speaker.toggle();
});
function explainMissingMap(error: unknown): never {
  loading.finish();
  opening?.cancel();
  if (error instanceof MapMissingError) requirePresent(document.querySelector<HTMLElement>("#school"), "#school element").textContent = `${speaker.say("missingMap")} ${schoolId}`;
  throw error;
}
const seenKey = `back-to-campus.opening.${schoolId}`;
const opening = shouldOpen({ search: window.location.search, hasPose: poseFromAddress() !== undefined, wasSeen: window.localStorage.getItem(seenKey) !== null, wantsStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches })
  ? closeEyes({ element: requirePresent(document.querySelector<HTMLElement>("#eyelids"), "#eyelids element"), onEnd: () => window.localStorage.setItem(seenKey, "yes") })
  : undefined;
const loading = createLoadingNote(requirePresent(document.querySelector<HTMLElement>("#loading"), "#loading element"), { say: speaker.say, schoolId });
for (const trouble of ["error", "unhandledrejection"] as const) window.addEventListener(trouble, loading.fail);
askForSky(look);
const mapPackage = loadMapPackage(schoolId, (summary) => void workAhead(summary));
const arriving = Promise.all([mapPackage.catch(explainMissingMap), loadLandmarks(schoolId), loadMemories(schoolId)]);
loadLeafPhotos().catch(() => undefined);
void mapPackage.then(() => askForFirstPictures(picturesOf(schoolId)), () => undefined);
teachLayerDepth();
const renderer = createRenderer(requirePresent(document.querySelector<HTMLElement>("#stage"), "#stage element"));
const scene = new Scene();
const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, DEPTH.near, 4000);
camera.rotation.order = "YXZ";
const day = await loadSkyPicture(WEATHER.day.sky.url, SRGBColorSpace);
allowDrawnShading();
const atmosphere = createAtmosphere(scene, renderer);
atmosphere.addTime("day", day);
const [map, crafted, memories] = await arriving;
const { summary } = map;
const nameTab = (): void => { document.title = `${summary.name} · ${speaker.say("title")}`; };
nameTab();
speaker.onChange(nameTab);
requirePresent(document.querySelector<HTMLElement>("#school"), "#school element").textContent = summary.name;
await loading.show("layingGround");
const terrain = createHeightGrid(summary.areaMeters, map.terrain);
const roofs = createHeightGrid(summary.areaMeters, map.roofs);
const streamOf = createRandomStreams(1847);
const visitSeed = Math.floor(performance.timeOrigin);
const TRIED_WAYS: ReadonlySet<string> = new Set(["footway", "path", "steps", "pedestrian", "cycleway", "service"]);
const generated = { ...summary, lines: outsideOwned(summary.lines, crafted.ownedAreas) };
const decks = readDecks(generated, terrain);
const stairs = createStairs(planStairs(generated, terrain.heightAt));
const signSpots = placeSigns(summary);
const walkWorld = campusWalkWorld(summary, { terrain, decks, crafted, signs: signSpots });
const volumes = createVolumes(summary.buildings, { ...crafted, roofAt: roofs.heightAt, groundAt: terrain.heightAt });
const signs = createSigns(signSpots, summary.signColors, withFilledGround(terrain, summary.retainingWalls).heightAt);
const aerial = pictureSoon(map.aerialUrl);
aerial.colorSpace = SRGBColorSpace;
aerial.anisotropy = AERIAL_ANISOTROPY;

const campusDrawings = new Map<Look, CampusDrawing>();
function drawingNow(): CampusDrawing {
  const known = campusDrawings.get(look) ?? createCampusDrawing(summary, { centimeters: map.terrain, style: MAP_STYLES[look] });
  campusDrawings.set(look, known);
  return known;
}

let sunsetSky: Promise<void> | undefined;
const prepareSunset = (): Promise<void> => (sunsetSky ??= loadSkyPicture(WEATHER.sunset.sky.url, SRGBColorSpace).then((picture) => atmosphere.addTime("sunset", picture)));
let drawnSky: DrawnSky | undefined;
async function prepareDrawnSky(): Promise<void> {
  drawnSky ??= createDrawnSky(scene, { sunDirection: atmosphere.visibleSun, clouds: await loadSkyPicture(PAINTED_CLOUDS_URL, NoColorSpace), visitSeed });
}
if (look === "drawn") await prepareDrawnSky();
const TONES = { real: renderer.toneMapping, drawn: NeutralToneMapping } as const;
const leafLight = { direction: atmosphere.visibleSun, color: new Color(), wind: { value: 0 }, breeze: { value: 0 } };
const windowLights = createWindowLights();
const lampSpots = crafted.lamps ?? [];
const lamps = createLamps(lampSpots, lampFooting(terrain, walkWorld.surfaceAt));
const roofSource = { roofs, aerial, aerialMeters: summary.aerialMeters };
const ordinary = summary.buildings.filter(({ isLandmark }) => !isLandmark);
const shopNames = createShopNames(ordinary, terrain.heightAt);
const halls = summary.buildings.filter(({ isLandmark, id }) => isLandmark && !crafted.withOwnRoof.has(id)).map((hall) => ({ ...hall, isRoofMeasured: false }));
await loading.show("raisingBuildings");
const planted = clearOfBridges([...summary.trees, ...crafted.plants], [...decks, ...crafted.decks], terrain.heightAt);
const plantTrees = (wanted: Look): Promise<Group> => createTrees(planted, { look: wanted, terrain: withFilledGround(terrain, summary.retainingWalls), streamOf, leafLight });
const landmarkPieces = await crafted.create(summary.buildings, terrain, streamOf);
await breathe();
const ground = await createGround(map, { terrain, aerial, indoors: indoorCells(volumes, summary.areaMeters) }, streamOf("ground"));
await breathe();
const buildings = await createBuildings(ordinary, { ...roofSource, terrain, windowLights }, streamOf("building surfaces"));
await breathe();
const trees = await plantTrees(look);
await breathe();
const water = createWaterSurface(summary, { terrain, surfaces: ground.surfaces }, streamOf("river"));
const planner = createPlanner();
const builtOnce = [ground.group, buildings.group, createRoofs(halls, roofSource), createBridges(decks, { terrain, waterLevel: summary.waterLevel, concrete: ground.concrete }), stairs, createQuays(summary.quays, { waterLevel: summary.waterLevel, paving: ground.material, concrete: ground.concrete }), createRetainingWalls(summary.retainingWalls, { ground: ground.material, concrete: ground.concrete, stone: createRubbleTextures(streamOf("retaining wall stone")), brick: tiledMaterial(await loadSurface("mallBrick")) }), createShoreRocks(summary.rocks, { groundAt: terrain.heightAt, waterLevel: summary.waterLevel, planner }, streamOf("shore rocks"))];
const settleLayers = renderer.capabilities.reversedDepthBuffer ? settleByDistance : (): void => undefined;
builtOnce.forEach(settleLayers);
scene.add(...builtOnce, ground.blades.mesh, trees, lamps.group, signs.group, shopNames.group);
const grown = new Group();
scene.add(grown, water.mesh);
const floodlights = createFloodlights(crafted.floodlights ?? []);
scene.add(floodlights.group);
const isFilming = new URLSearchParams(window.location.search).has("film");
const crowd = (opening === undefined && !isFilming) || crafted.crowd === undefined ? undefined : createCrowd(crafted.crowd(), streamOf("crowd"));
if (crowd !== undefined) scene.add(crowd.mesh);
await breathe();
const streetPieces = createStreets(summary, { terrain, groundMaterial: ground.material, concrete: ground.concrete });
const growth = createGrowth([...piecesOf("crafted buildings", landmarkPieces), ...buildings.pieces, ...piecesOf("streets", streetPieces)], { now: () => performance.now(), place: (built) => {
  for (const part of built) {
    settleLayers(part);
    windowLights.addToBuildings(part);
    floodlights.addLamps(part);
    dressIn(look, part);
    grown.add(part);
    planThinParts(part, planner);
    part.updateMatrixWorld();
  }
} });
mirrorOnlyWhenSeen(water.mesh);

for (const [part, thing] of [["terrain", ground.group], ["grass", ground.blades.mesh], ["trees", trees], ["plain buildings", buildings.group], ["water", water.mesh]] as const) belongsTo(part, thing);
for (const thing of [...builtOnce, lamps.group, signs.group, shopNames.group, floodlights.group]) if (partOf(thing) === undefined) belongsTo("small things", thing);

await loading.show("drawingFirstView");
const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const occlusion = createCornerShading(scene, camera);
const withoutOcclusion = new RenderPass(scene, camera);
withoutOcclusion.enabled = false;
if (renderer.capabilities.reversedDepthBuffer) occlusion.beautyRenderTarget.depthTexture.type = FloatType;
composer.addPass(occlusion);
composer.addPass(withoutOcclusion);
const shafts = createSunShafts();
const bloom = new UnrealBloomPass(new Vector2(1, 1), WEATHER.sunset.glow.bloom, 0.75, 1.6);
composer.addPass(shafts.pass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const drawnGrade = createDrawnGrade();
composer.addPass(drawnGrade);
const smoothEdges = new SMAAPass();
composer.addPass(smoothEdges);

const travel = createTravel(walkWorld, volumes.topAt);
let position: WalkerPosition = travel.spot();
let gaze = { heading: 0, pitch: 0 };
let time: TimeOfDay = "day";
const AWAKE = { lift: 0, turn: 0, roll: 0 };
const held = new Set<string>();

type Pose = Pick<Place, "x" | "z" | "heading" | "pitch">;

function poseFromAddress(): Pose | undefined {
  const [x, z, heading, pitch] = window.location.hash.slice(1).split(",").filter(Boolean).map(Number);
  if (x === undefined || z === undefined || heading === undefined || pitch === undefined) return undefined;
  return { x, z, heading, pitch };
}

function goTo({ x, z, heading, pitch }: Pose): void {
  travel.goTo({ x, z });
  position = travel.spot();
  gaze = { heading, pitch };
}

async function changeTime(next: TimeOfDay): Promise<void> {
  time = next;
  if (next === "sunset") await prepareSunset();
  if (time !== next) return;
  atmosphere.setTime(next, look);
  const dimmed = look === "drawn" ? (WEATHER[next].drawn.light ?? 1) : 1;
  drawnSky?.show(look === "drawn");
  if (look === "drawn") {
    atmosphere.hideSky();
    atmosphere.dimBy(dimmed);
    drawnSky?.setTime(next);
  }
  const { water: river, glow } = weatherOf(look)[next];
  water.setSun({ direction: atmosphere.visibleSun, color: atmosphere.sun.color.clone().multiplyScalar(river.sunStrength), bodyLight: new Color(...river.bodyLight), bleach: river.bleach });
  leafLight.color.copy(atmosphere.sun.color).multiplyScalar(glow.leaves * dimmed);
  bloom.strength = glow.bloom;
  lamps.setGlow(glow.lamps);
  windowLights.setGlow(glow.windows);
  floodlights.setGlow(glow.floodlights);
  document.body.dataset["lighting"] = next;
}

renderer.domElement.addEventListener("webglcontextrestored", () => {
  atmosphere.rebakeLight();
  void changeTime(time);
});

function fitWindow(): void {
  const { width, height } = renderer.getSize(new Vector2());
  if (width !== window.innerWidth || height !== window.innerHeight) renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", fitWindow);
window.addEventListener("blur", () => held.clear());
window.addEventListener("keyup", ({ code }) => held.delete(code));
window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey) return;
  if (isKeyOf("atlas", event.code) && !(event.target instanceof HTMLInputElement)) {
    event.preventDefault();
    return openAtlas();
  }
  if (atlas.isOpen()) return;
  if (isKeyOf("up", event.code)) event.preventDefault();
  held.add(event.code);
  if (event.repeat) return;
  if (isKeyOf("language", event.code)) speaker.toggle();
  if (isKeyOf("look", event.code)) void switchLook();
  if (isKeyOf("photo", event.code)) void takePhoto();
  if (isKeyOf("sound", event.code)) toggleSound();
  if (isKeyOf("time", event.code)) void changeTime(time === "day" ? "sunset" : "day");
});
renderer.domElement.addEventListener("pointermove", ({ buttons, movementX, movementY }) => {
  if (buttons === 0) return;
  gaze = { heading: gaze.heading + movementX * LOOK_SPEED, pitch: clampPitch(gaze.pitch + movementY * LOOK_SPEED) };
});

const axis = (positive: readonly string[], negative: readonly string[]): number =>
  Number(positive.some((code) => held.has(code))) - Number(negative.some((code) => held.has(code)));

function walk(seconds: number): void {
  const input = {
    forward: axis(KEYS.forward, KEYS.back),
    right: axis(KEYS.right, KEYS.left),
    heading: gaze.heading,
    up: axis(KEYS.up, KEYS.down),
    pitch: gaze.pitch,
    isRunning: KEYS.run.some((code) => held.has(code)),
    seconds,
  };
  gaze = { ...gaze, heading: gaze.heading + axis(KEYS.turnLeft, KEYS.turnRight) * seconds * 1.6 };
  position = travel.step(input);
  lookFromEyes(AWAKE);
}

let photoSight: Sight | undefined;

function lookFromEyes({ lift, turn, roll }: typeof AWAKE): void {
  if (photoSight !== undefined) return lookLikePhoto(photoSight);
  camera.position.set(position.x, position.y + EYE_HEIGHT, position.z);
  camera.rotation.set(gaze.pitch + lift, gaze.heading + turn, roll);
}

function lookLikePhoto({ eye, compass, pitch, fov }: Sight): void {
  camera.position.set(...eye);
  camera.rotation.set(MathUtils.degToRad(pitch), -MathUtils.degToRad(compass), 0);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

fitWindow();
const destinations = destinationsOf(withMemories(summary.places, memories), summary.buildings);
const isTaken = (x: number, z: number): boolean => walkWorld.isBlocked(x, z, Number.POSITIVE_INFINITY);
function walkUpTo(wanted: Spot, target: Spot): void {
  const free = nearestFree(wanted, isTaken);
  if (free === undefined) return;
  const isSame = free.x === target.x && free.z === target.z;
  goTo({ ...free, heading: isSame ? gaze.heading : facing(free, target), pitch: 0 });
}
const atlas = createAtlas(requirePresent(document.querySelector<HTMLDialogElement>("#atlas"), "#atlas element"), { speaker, area: summary.areaMeters, drawingNow, destinations, gold: goldBuildings(summary.buildings) }, {
  goToDestination: (destination: Destination) => {
    const { place, street, middle } = destination;
    const own = summary.buildings.find(({ id }) => id === destination.buildingId);
    const door = own === undefined ? undefined : frontDoorOf(own, terrain.heightAt);
    const arrival = spotBeforeSign([...signSpots, ...(door === undefined ? [] : [door])], destination, { trees: planted, isBlocked: isTaken });
    if (arrival !== undefined) return walkUpTo(arrival.stand, arrival.sign);
    return place === undefined ? walkUpTo(street ?? middle, middle) : goTo(place);
  },
  goToSpot: (spot) => walkUpTo(spot, spot),
});
const minimapButton = requirePresent(document.querySelector<HTMLElement>("#minimap"), "#minimap element");
const updateMinimap = createMinimap(minimapButton, drawingNow, { destinations, grounds: summary.grounds });
const openAtlas = (): void => {
  held.clear();
  minimapButton.blur();
  atlas.toggle({ x: position.x, z: position.z, heading: gaze.heading });
};
minimapButton.addEventListener("click", openAtlas);
const forests = new Map<Look, Group>([[look, trees]]);
let isSwitching = false;
async function switchLook(): Promise<void> {
  if (isSwitching) return;
  isSwitching = true;
  const next = otherLook(look);
  const [wash] = await Promise.all([washInto(next, lookButton), prepareDrawnSky()]);
  await wearLook(next);
  window.history.replaceState(null, "", addressInLook(window.location.href, next, { x: position.x, z: position.z, heading: gaze.heading, pitch: gaze.pitch }));
  requestAnimationFrame(() => requestAnimationFrame(wash.lift));
  isSwitching = false;
}
async function wearLook(next: Look): Promise<void> {
  const planted = forests.get(next) ?? await plantTrees(next);
  look = next;
  forests.set(next, planted);
  scene.add(planted);
  planted.updateMatrixWorld(true);
  for (const [wanted, forest] of forests) forest.visible = wanted === next;
  showLook();
  await setUpLook();
}
async function setUpLook(): Promise<void> {
  renderer.toneMapping = TONES[look];
  drawnGrade.enabled = look === "drawn";
  dressIn(look, scene);
  await changeTime(time);
}
window.addEventListener("pageshow", ({ persisted }) => { if (persisted) window.location.reload(); });
lookButton.addEventListener("click", () => void switchLook());
const soundButton = requirePresent(document.querySelector<HTMLElement>("#sound"), "#sound element");
const sound = createCampusSound(window.localStorage);
const showSound = (): void => {
  soundButton.dataset["muted"] = sound.isMuted() ? "yes" : "no";
  soundButton.dataset["sayLabel"] = sound.isMuted() ? "soundOn" : "soundOff";
  translatePage(document, speaker);
};
function toggleSound(): void {
  sound.toggle();
  showSound();
}
showSound();
soundButton.addEventListener("click", () => {
  soundButton.blur();
  toggleSound();
});
for (const gesture of ["pointerup", "keydown"] as const) window.addEventListener(gesture, ({ target }) => { if (!(target instanceof Node && soundButton.contains(target))) sound.wake(); });
document.addEventListener("visibilitychange", () => (document.hidden ? sound.pause() : sound.wake()));
const cameraButton = requirePresent(document.querySelector<HTMLElement>("#camera"), "#camera element");
const takePhoto = createCamera({
  canvas: renderer.domElement,
  print: requirePresent(document.querySelector<HTMLElement>("#print"), "#print element"),
  draw: () => composer.render(),
  caption: () => ({ school: summary.name, place: nearestNamed(destinations, position, summary.grounds)?.name ?? "", takenAt: new Date() }),
});
cameraButton.addEventListener("click", () => {
  cameraButton.blur();
  void takePhoto();
});
goTo(poseFromAddress() ?? crafted.start ?? requirePresent(summary.places[0], "first place"));
window.addEventListener("hashchange", () => {
  const pose = poseFromAddress();
  if (pose !== undefined) goTo(pose);
});
await setUpLook();
await breathe();
await growth.growNearby(position, { meters: FIRST_VIEW_METERS, milliseconds: GROWTH_MS_PER_FRAME, breathe });
scene.updateMatrixWorld();
await breathe();
await picturesArrived();
await warmUp(renderer, { scene, camera, target: composer.renderTarget1, pictures: [aerial, ground.cover, ground.surfaces] });
scene.matrixWorldAutoUpdate = false;
if (new URLSearchParams(window.location.search).has("inspect")) {
  const { createInspector } = await import("./inspect/inspector");
  const { createEffects } = await import("./inspect/effects");
  Object.assign(window, { campusInspector: createInspector({
    renderer, scene, terrain: withFilledGround(terrain, summary.retainingWalls), world: walkWorld, growAround: (spot, meters) => growth.growWithin(spot, meters),
    solids: new Set<Object3D>([...builtOnce, grown, water.mesh]), covers: [trees], decks: [...decks, ...crafted.decks],
    walls: [...summary.buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)).map(({ ring }) => ring), ...crafted.walls],
    buildings: summary.buildings.filter(blocksWalkers).map(({ ring }) => ring), trees: planted, lamps: lampSpots, signs: signSpots, waterLevel: summary.waterLevel, walks: generated.lines.filter(({ kind, tunnel }) => TRIED_WAYS.has(kind) && !tunnel),
    standAt: (sight) => { photoSight = sight; },
    draw: () => composer.render(), showWhole: () => { planner.showWhole(); ground.blades.showWhole(); gathering?.showApart(); }, effects: createEffects({ renderer, composer, occlusion, withoutOcclusion, passes: { "sun shafts": shafts.pass, bloom, "smooth edges": smoothEdges, "drawn grade": drawnGrade } }), thingsOf: (part) => [...scene.children, ...grown.children].filter((thing) => partOf(thing) === part),
    camera, sun: atmosphere.visibleSun, light: atmosphere.lightDirection, blow: (seconds) => { atmosphere.blow(seconds); drawnSky?.blow(seconds); }, shadeAround: atmosphere.update,
  }) });
}
const still = new Set<Object3D>([ground.group, buildings.group, trees, grown]);
const moving = scene.children.filter((child) => !still.has(child));
let isGrown = false;
let gathering: Gathering | undefined;
function growRest(): void {
  if (isGrown) return;
  growth.growFor(position, opening?.isPlaying() ? GROWTH_MS_WHILE_DREAMING : GROWTH_MS_PER_FRAME);
  if (!growth.isDone()) return;
  isGrown = true;
  atmosphere.drawFarShadowsAgain();
  gathering = gatherAlike([...scene.children.filter((thing) => thing !== grown), ...grown.children], { site: grown, prepare: (batch) => compileAhead(renderer, batch, { scene, camera, target: composer.renderTarget1 }) });
  void picturesArrived().then(() => { document.body.dataset["grown"] = "yes"; });
  void giveWeight();
  void sharpenPictures();
}
async function giveWeight(): Promise<void> {
  const { bodyOnCampus } = await import("./physics/bodyOnCampus");
  travel.embody(await bodyOnCampus(generated, { terrain, decks, crafted, signs: signSpots, plants: crafted.plants, lamps: lampSpots }));
  position = travel.spot();
  document.body.dataset["embodied"] = "yes";
}
async function sharpenPictures(): Promise<void> {
  await prepareSunset();
  if (map.sharpUrls === undefined) return;
  await sharpen(ground.cover, map.sharpUrls.ground);
  await sharpen(aerial, map.sharpUrls.aerial);
  await sharpen(ground.surfaces, map.sharpUrls.roads);
  document.body.dataset["sharp"] = "yes";
}
const cheerRandom = streamOf("cheers");
let isCrowdHere = crowd !== undefined;
function dream(eyes: Opening, seconds: number): void {
  lookFromEyes(eyes.advance(seconds));
  if (crowd === undefined || !isCrowdHere) return;
  const clock = eyes.isPlaying() ? eyes.clock() : Number.POSITIVE_INFINITY;
  crowd.show({ seconds: clock, presence: crowdAt(clock) });
  sound.cheer(cheerAt(clock), cheerRandom);
  isCrowdHere = eyes.isPlaying();
  if (!isCrowdHere) crowd.leave();
}
let previous = performance.now();
let elapsedSeconds = 0;
renderer.setAnimationLoop((now) => {
  const passed = (now - previous) / 1000;
  const seconds = Math.min(MAX_FRAME_SECONDS, passed);
  previous = now;
  if (opening?.isPlaying()) dream(opening, Math.min(MAX_DREAM_FRAME_SECONDS, passed));
  else walk(seconds);
  moveWorld(seconds, position);
  growRest();
  composer.render();
});
function moveWorld(seconds: number, shaded: WalkerPosition): void {
  elapsedSeconds += seconds;
  const breeze = breezeAt(elapsedSeconds, visitSeed);
  leafLight.wind.value = elapsedSeconds;
  leafLight.breeze.value = breeze;
  sound.follow(breeze);
  atmosphere.blow(elapsedSeconds);
  drawnSky?.blow(elapsedSeconds);
  if (look === "drawn") drawnSky?.seeFrom(camera.position.y - terrain.heightAt(camera.position.x, camera.position.z));
  atmosphere.update(new Vector3(shaded.x, shaded.y, shaded.z));
  shafts.aim(camera, atmosphere.visibleSun, weatherOf(look)[time].glow.shafts);
  ground.blades.follow(camera, { seconds: elapsedSeconds, breeze, veer: veerAt(elapsedSeconds, visitSeed) });
  planner.follow(camera.position, camera.fov / FIELD_OF_VIEW);
  buildings.follow(camera.position);
  gathering?.follow();
  signs.follow(camera.position);
  shopNames.follow(camera.position);
  dressIn(look, signs.group);
  dressIn(look, shopNames.group);
  updateMinimap({ x: position.x, z: position.z, heading: gaze.heading });
  water.advance(seconds);
  for (const child of moving) child.updateMatrixWorld();
}
if (isFilming) {
  const { createFilmSet } = await import("./inspect/filmSet");
  Object.assign(window, { campusFilm: createFilmSet({
    groundAt: (x, z) => walkWorld.surfaceAt(x, z, Number.POSITIVE_INFINITY),
    stop: () => renderer.setAnimationLoop(null),
    changeTime,
    restart: () => { elapsedSeconds = 0; },
    random: streamOf("cheers"),
    eyelids: requirePresent(document.querySelector<HTMLElement>("#eyelids"), "#eyelids element"),
    draw: ({ eye, heading, pitch, step, shaded }) => {
      camera.position.set(eye.x, eye.y, eye.z);
      camera.rotation.set(pitch, heading, 0);
      moveWorld(step, shaded);
      crowd?.show({ seconds: elapsedSeconds, presence: 1 });
      composer.render();
    },
  }) });
}
if (opening === undefined) requestAnimationFrame(loading.finish);
else {
  opening.whenTouched(loading.finish);
  await loading.show("openEyes");
}
const visits = await countVisit({ schoolId, isAutomated: navigator.webdriver }, { memory: window.localStorage, ask: window.fetch.bind(window) });
if (visits !== undefined) {
  const visitsLine = requirePresent(document.querySelector<HTMLElement>("#visits"), "#visits element");
  const tellVisits = (): void => { visitsLine.textContent = `${visits.toLocaleString("en-US")} ${speaker.say("visits")}`; };
  tellVisits();
  speaker.onChange(tellVisits);
}
