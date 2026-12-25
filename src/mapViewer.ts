import { Color, Group, HalfFloatType, NeutralToneMapping, PerspectiveCamera, Scene, NoColorSpace, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from "three";
import type { Object3D } from "three";
import { createDrawnGrade } from "./look/drawnGrade";
import { installDrawnShading } from "./look/drawnShading";
import { loadSkyPicture } from "./atmosphere/skyPanorama";
import { createDrawnSky, PAINTED_CLOUDS_URL } from "./look/drawnSky";
import { addressInLook, lookFrom, otherLook } from "./look/look";
import { createGrowth } from "./world/growth";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { N8AOPass } from "n8ao";
import { blocksWalkers } from "./world/buildings/raised";
import { createWindowLights } from "./architecture/windowLights";
import { createAtmosphere } from "./atmosphere/atmosphere";
import { breezeAt, veerAt } from "./atmosphere/breeze";
import { WEATHER } from "./atmosphere/weather";
import type { TimeOfDay } from "./atmosphere/weather";
import { createCampusSound } from "./sound/campusSound";
import { createSunShafts } from "./atmosphere/sunShafts";
import { requirePresent } from "./invariant";
import { createRandomStreams } from "./random";
import { createRenderer } from "./renderer";
import { isKeyOf, KEYS } from "./app/keys";
import { clampPitch, stepFlyer } from "./walk/flyer";
import { stepWalker } from "./walk/walker";
import type { WalkerPosition } from "./walk/walker";
import { outsideOwned, readDecks } from "./world/bridges";
import { createBridges } from "./world/createBridges";
import { createBuildings } from "./world/buildings/createBuildings";
import { createRoofs } from "./world/buildings/flatRoofs";
import { createGround } from "./world/ground";
import { createHeightGrid } from "./world/heightGrid";
import { createLamps, lampPositions } from "./world/lamps";
import { loadMapPackage, MapMissingError } from "./world/mapPackage";
import type { Place } from "./world/mapPackage";
import { loadPicture } from "./assets/loadPicture";
import { createSpeaker, translatePage } from "./app/language";
import { createLoadingNote } from "./app/loadingNote";
import { createAtlas } from "./app/atlas";
import { createCampusDrawing } from "./app/campusDrawing";
import { destinationsOf, facing, nearestFree, nearestNamed, spotBeforeSign } from "./app/destinations";
import type { Destination, Spot } from "./app/destinations";
import { MAP_STYLES } from "./app/mapStyle";
import { createCamera } from "./app/photo";
import { createMinimap } from "./app/minimap";
import { playOpening, shouldOpen } from "./app/opening";
import type { Opening } from "./app/opening";
import { loadLandmarks, schoolIdFrom } from "./app/schoolLandmarks";
import type { SchoolOpening } from "./app/schoolLandmarks";
import { frontDoorOf } from "./world/buildings/frontDoor";
import { createSigns, signRings } from "./world/signs/createSigns";
import { createShopNames } from "./world/signs/shopNames";
import { placeSigns } from "./world/signs/placeSigns";
import { createQuays, quayDecks } from "./world/quays";
import { createRetainingWalls, retainingWallDecks, retainingWallRings, withFilledGround } from "./world/retainingWalls";
import { loadSurface } from "./assets/materials/loadSurface";
import { tiledMaterial } from "./assets/materials/tiledMaterial";
import { createRubbleTextures } from "./architecture/rubble";
import { loadMemories, withMemories } from "./world/memories";
import { createShoreRocks } from "./world/shoreRocks";
import { createStairs, planStairs } from "./world/stairs";
import { createStreets } from "./world/streets/createStreets";
import { createWalkWorld, withWater } from "./world/surface";
import { createTrees } from "./world/trees";
import { createWaterSurface } from "./world/water";
import "./style.css";

const AERIAL_ANISOTROPY = 16;
const FIRST_VIEW_METERS = 120;
const GROWTH_MS_PER_FRAME = 30;
const EYE_HEIGHT = 1.7;
const LOOK_SPEED = 0.0032;
const MAX_FRAME_SECONDS = 0.05;

const schoolId = schoolIdFrom(window.location.search);
const look = lookFrom(window.location.search);
const speaker = createSpeaker(window.localStorage);
const lookButton = requirePresent(document.querySelector<HTMLElement>("#look"), "#look element");
document.body.dataset["look"] = look;
lookButton.dataset["sayLabel"] = look === "drawn" ? "realLook" : "drawnLook";
translatePage(document, speaker);
speaker.onChange(() => translatePage(document, speaker));
const languageButton = requirePresent(document.querySelector<HTMLElement>("#language"), "#language element");
languageButton.addEventListener("click", () => {
  languageButton.blur();
  speaker.toggle();
});
function explainMissingMap(error: unknown): never {
  loading.finish();
  if (error instanceof MapMissingError) requirePresent(document.querySelector<HTMLElement>("#school"), "#school element").textContent = `${speaker.say("missingMap")} ${schoolId}`;
  throw error;
}
const loading = createLoadingNote(requirePresent(document.querySelector<HTMLElement>("#loading"), "#loading element"), speaker);
const [map, crafted, memories] = await Promise.all([loadMapPackage(schoolId).catch(explainMissingMap), loadLandmarks(schoolId), loadMemories(schoolId)]);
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
const generated = { ...summary, lines: outsideOwned(summary.lines, crafted.ownedAreas) };
const decks = readDecks(generated, terrain);
const stairs = createStairs(planStairs(generated, terrain.heightAt));
const signSpots = placeSigns(summary);
const walkWorld = withWater(createWalkWorld(terrain, [...summary.buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)), ...[...crafted.walls, ...signRings(signSpots), ...retainingWallRings(summary.retainingWalls)].map((ring) => ({ ring }))], [...decks, ...crafted.decks, ...quayDecks(summary.quays), ...retainingWallDecks(summary.retainingWalls)]), summary.waterLevel);
const signs = createSigns(signSpots, summary.signColors, terrain.heightAt);
const aerial = await loadPicture(map.aerialUrl);
aerial.colorSpace = SRGBColorSpace;
aerial.anisotropy = AERIAL_ANISOTROPY;

const drawCampus = createCampusDrawing(summary, { centimeters: map.terrain, style: MAP_STYLES[look] });

const renderer = createRenderer(requirePresent(document.querySelector<HTMLElement>("#stage"), "#stage element"));
const scene = new Scene();
const camera = new PerspectiveCamera(58, 1, 0.2, 4000);
camera.rotation.order = "YXZ";
const [day, sunset, paintedClouds] = await Promise.all([loadSkyPicture(WEATHER.day.sky.url, SRGBColorSpace), loadSkyPicture(WEATHER.sunset.sky.url, SRGBColorSpace), look === "drawn" ? loadSkyPicture(PAINTED_CLOUDS_URL, NoColorSpace) : undefined]);
const atmosphere = createAtmosphere(scene, renderer, { day, sunset });
if (look === "drawn") installDrawnShading();
const drawnSky = paintedClouds === undefined ? undefined : createDrawnSky(scene, { sunDirection: atmosphere.visibleSun, clouds: paintedClouds, visitSeed });
if (look === "drawn") renderer.toneMapping = NeutralToneMapping;
const leafLight = { direction: atmosphere.visibleSun, color: new Color(), wind: { value: 0 }, breeze: { value: 0 } };
const windowLights = createWindowLights();
const lamps = createLamps(summary, terrain);
const roofSource = { roofs, aerial, aerialMeters: summary.aerialMeters };
const ordinary = summary.buildings.filter(({ isLandmark }) => !isLandmark);
const shopNames = createShopNames(ordinary, terrain.heightAt);
const halls = summary.buildings.filter(({ isLandmark, id }) => isLandmark && !crafted.withOwnRoof.has(id)).map((hall) => ({ ...hall, isRoofMeasured: false }));
await loading.show("raisingBuildings");
const [landmarkPieces, ground, buildings, trees] = await Promise.all([
  crafted.create(summary.buildings, terrain, streamOf),
  createGround(map, { terrain, aerial }, streamOf("ground")),
  createBuildings(ordinary, { ...roofSource, terrain, windowLights }, streamOf("building surfaces")),
  createTrees([...summary.trees, ...crafted.plants], { look, terrain: withFilledGround(terrain, summary.retainingWalls), streamOf, leafLight }),
]);
const water = createWaterSurface(summary, { terrain, surfaces: ground.surfaces }, streamOf("river"));
const builtOnce = [ground.group, buildings.group, createRoofs(halls, roofSource), createBridges(decks, { terrain, waterLevel: summary.waterLevel, concrete: ground.concrete }), stairs, createQuays(summary.quays, { waterLevel: summary.waterLevel, paving: ground.material, concrete: ground.concrete }), createRetainingWalls(summary.retainingWalls, { ground: ground.material, concrete: ground.concrete, stone: createRubbleTextures(streamOf("retaining wall stone")), brick: tiledMaterial(await loadSurface("mallBrick")) }), createShoreRocks(summary.rocks, { groundAt: terrain.heightAt, waterLevel: summary.waterLevel }, streamOf("shore rocks"))];
scene.add(...builtOnce, ground.blades.mesh, trees, lamps.group, signs.group, shopNames.group);
const grown = new Group();
scene.add(grown, water.mesh);
const growth = createGrowth([...landmarkPieces, ...buildings.pieces, ...createStreets(summary, { terrain, groundMaterial: ground.material, concrete: ground.concrete })], { now: () => performance.now(), place: (built) => {
  for (const part of built) {
    windowLights.addToBuildings(part);
    grown.add(part);
    part.updateMatrixWorld();
  }
} });

await loading.show("drawingFirstView");
const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const occlusion = new N8AOPass(scene, camera, 1, 1);
Object.assign(occlusion.configuration, { aoRadius: 2.2, distanceFalloff: 0.6, intensity: 2.4, gammaCorrection: false, halfRes: true, transparencyAware: false });
composer.addPass(occlusion);
const shafts = createSunShafts();
const bloom = new UnrealBloomPass(new Vector2(1, 1), WEATHER.sunset.glow.bloom, 0.75, 1.6);
composer.addPass(shafts.pass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
if (look === "drawn") composer.addPass(createDrawnGrade());
composer.addPass(new SMAAPass());

let position: WalkerPosition = { x: 0, y: 0, z: 0 };
let gaze = { heading: 0, pitch: 0 };
let time: TimeOfDay = "day";
let isOverhead = false;
let isFlying = false;
const held = new Set<string>();
const WALKING = ["forward", "back", "left", "right"] as const;
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enabled = false;
orbit.maxPolarAngle = Math.PI * 0.47;

type Pose = Pick<Place, "x" | "z" | "heading" | "pitch">;

function poseFromAddress(): Pose | undefined {
  const [x, z, heading, pitch] = window.location.hash.slice(1).split(",").filter(Boolean).map(Number);
  if (x === undefined || z === undefined || heading === undefined || pitch === undefined) return undefined;
  return { x, z, heading, pitch };
}

function goTo({ x, z, heading, pitch }: Pose): void {
  isFlying = false;
  position = { x, y: walkWorld.surfaceAt(x, z, Number.POSITIVE_INFINITY), z };
  gaze = { heading, pitch };
}

async function changeTime(next: TimeOfDay): Promise<void> {
  time = next;
  atmosphere.setTime(next);
  const dimmed = drawnSky === undefined ? 1 : (WEATHER[next].drawn.light ?? 1);
  if (drawnSky !== undefined) {
    atmosphere.hideSky();
    atmosphere.dimBy(dimmed);
  }
  drawnSky?.setTime(next);
  const { water: river, glow } = WEATHER[next];
  water.setSun({ direction: atmosphere.visibleSun, color: atmosphere.sun.color.clone().multiplyScalar(river.sunStrength), bodyLight: new Color(...river.bodyLight) });
  leafLight.color.copy(atmosphere.sun.color).multiplyScalar(glow.leaves * dimmed);
  bloom.strength = glow.bloom;
  lamps.setGlow(glow.lamps);
  windowLights.setGlow(glow.windows);
  document.body.dataset["lighting"] = next;
}

function toggleOverhead(): void {
  isOverhead = !isOverhead;
  orbit.enabled = isOverhead;
  if (!isOverhead) return;
  orbit.target.set(position.x, position.y, position.z);
  camera.position.set(position.x - 90, position.y + 190, position.z + 210);
  orbit.update();
}

function fitWindow(): void {
  renderer.setSize(window.innerWidth, window.innerHeight);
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
  if (isKeyOf("overhead", event.code) || (isOverhead && WALKING.some((action) => isKeyOf(action, event.code)))) toggleOverhead();
  if (isKeyOf("language", event.code)) speaker.toggle();
  if (isKeyOf("look", event.code)) switchLook();
  if (isKeyOf("photo", event.code)) void takePhoto();
  if (isKeyOf("sound", event.code)) toggleSound();
  if (isKeyOf("time", event.code)) void changeTime(time === "day" ? "sunset" : "day");
});
renderer.domElement.addEventListener("pointermove", ({ buttons, movementX, movementY }) => {
  if (isOverhead || buttons === 0) return;
  gaze = { heading: gaze.heading + movementX * LOOK_SPEED, pitch: clampPitch(gaze.pitch + movementY * LOOK_SPEED) };
});

const axis = (positive: readonly string[], negative: readonly string[]): number =>
  Number(positive.some((code) => held.has(code))) - Number(negative.some((code) => held.has(code)));

function walk(seconds: number): void {
  const input = {
    forward: axis(KEYS.forward, KEYS.back),
    right: axis(KEYS.right, KEYS.left),
    heading: gaze.heading,
    isRunning: KEYS.run.some((code) => held.has(code)),
    seconds,
  };
  gaze = { ...gaze, heading: gaze.heading + axis(KEYS.turnLeft, KEYS.turnRight) * seconds * 1.6 };
  const up = axis(KEYS.up, KEYS.down);
  if (isFlying || up > 0) ({ position, isFlying } = stepFlyer(position, { ...input, up, pitch: gaze.pitch }, walkWorld.surfaceAt));
  else position = stepWalker(position, input, walkWorld);
  lookFromEyes(gaze.pitch);
}

function lookFromEyes(pitch: number): void {
  camera.position.set(position.x, position.y + EYE_HEIGHT, position.z);
  camera.rotation.set(pitch, gaze.heading, 0);
}

fitWindow();
const visit = (place: Pose): void => {
  if (isOverhead) toggleOverhead();
  goTo(place);
};
const destinations = destinationsOf(withMemories(summary.places, memories), summary.buildings);
const isTaken = (x: number, z: number): boolean => walkWorld.isBlocked(x, z, Number.POSITIVE_INFINITY);
function walkUpTo(wanted: Spot, target: Spot): void {
  const free = nearestFree(wanted, isTaken);
  if (free === undefined) return;
  const isSame = free.x === target.x && free.z === target.z;
  visit({ ...free, heading: isSame ? gaze.heading : facing(free, target), pitch: 0 });
}
const atlas = createAtlas(requirePresent(document.querySelector<HTMLDialogElement>("#atlas"), "#atlas element"), { speaker, area: summary.areaMeters, drawing: drawCampus, destinations }, {
  goToDestination: (destination: Destination) => {
    const { place, street, middle } = destination;
    const own = summary.buildings.find(({ id }) => id === destination.buildingId);
    const door = own === undefined ? undefined : frontDoorOf(own, terrain.heightAt);
    const arrival = spotBeforeSign([...signSpots, ...(door === undefined ? [] : [door])], destination, { trees: [...summary.trees, ...crafted.plants], isBlocked: isTaken });
    if (arrival !== undefined) return walkUpTo(arrival.stand, arrival.sign);
    return place === undefined ? walkUpTo(street ?? middle, middle) : visit(place);
  },
  goToSpot: (spot) => walkUpTo(spot, spot),
});
const minimapButton = requirePresent(document.querySelector<HTMLElement>("#minimap"), "#minimap element");
const updateMinimap = createMinimap(minimapButton, drawCampus, { destinations, grounds: summary.grounds });
const openAtlas = (): void => {
  held.clear();
  minimapButton.blur();
  atlas.toggle({ x: position.x, z: position.z, heading: gaze.heading });
};
minimapButton.addEventListener("click", openAtlas);
const switchLook = (): void => window.location.assign(addressInLook(window.location.href, otherLook(look), { x: position.x, z: position.z, heading: gaze.heading, pitch: gaze.pitch }));
lookButton.addEventListener("click", switchLook);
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
const seenKey = `back-to-campus.opening.${schoolId}`;
const opening = crafted.opening !== undefined && shouldOpen({ search: window.location.search, hasPose: poseFromAddress() !== undefined, wasSeen: window.localStorage.getItem(seenKey) !== null, wantsStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches }) ? beginOpening(crafted.opening) : undefined;
visit(poseFromAddress() ?? crafted.start ?? requirePresent(summary.places[0], "first place"));
window.addEventListener("hashchange", () => {
  const pose = poseFromAddress();
  if (pose !== undefined) visit(pose);
});
await changeTime(time);
growth.growWithin(position, FIRST_VIEW_METERS);
scene.updateMatrixWorld();
scene.matrixWorldAutoUpdate = false;
if (new URLSearchParams(window.location.search).has("inspect")) {
  const { createInspector } = await import("./inspect/inspector");
  Object.assign(window, { campusInspector: createInspector({
    renderer, scene, terrain: withFilledGround(terrain, summary.retainingWalls), world: walkWorld, growAround: (spot, meters) => growth.growWithin(spot, meters),
    solids: new Set<Object3D>([...builtOnce, grown, water.mesh]), decks: [...decks, ...crafted.decks],
    walls: [...summary.buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)).map(({ ring }) => ring), ...crafted.walls],
    trees: summary.trees, lamps: lampPositions(summary), signs: signSpots,
    camera, sun: atmosphere.visibleSun, light: atmosphere.lightDirection, blow: (seconds) => { atmosphere.blow(seconds); drawnSky?.blow(seconds); },
  }) });
}
const still = new Set<Object3D>([ground.group, buildings.group, trees, grown]);
const moving = scene.children.filter((child) => !still.has(child));
function growRest(): void {
  if (document.body.dataset["grown"] !== undefined) return;
  growth.growFor(isOverhead ? orbit.target : position, GROWTH_MS_PER_FRAME);
  if (growth.isDone()) document.body.dataset["grown"] = "yes";
}
function beginOpening({ caption, dress }: SchoolOpening): Opening {
  const eyelids = requirePresent(document.querySelector<HTMLElement>("#eyelids"), "#eyelids element");
  requirePresent(eyelids.querySelector("p"), "words on the eyelids").textContent = caption[speaker.language()];
  scene.add(...dress(streamOf("orientation day")));
  return playOpening({ element: eyelids, onEnd: () => window.localStorage.setItem(seenKey, "yes") });
}
let previous = performance.now();
let elapsedSeconds = 0;
renderer.setAnimationLoop((now) => {
  const seconds = Math.min(MAX_FRAME_SECONDS, (now - previous) / 1000);
  previous = now;
  if (isOverhead) orbit.update();
  else if (opening?.isPlaying()) {
    const { lift } = opening.advance(seconds);
    lookFromEyes(gaze.pitch + lift);
  } else walk(seconds);
  elapsedSeconds += seconds;
  const breeze = breezeAt(elapsedSeconds, visitSeed);
  leafLight.wind.value = elapsedSeconds;
  leafLight.breeze.value = breeze;
  sound.follow(breeze);
  atmosphere.blow(elapsedSeconds);
  drawnSky?.blow(elapsedSeconds);
  drawnSky?.seeFrom(camera.position.y - terrain.heightAt(camera.position.x, camera.position.z));
  atmosphere.update(isOverhead ? orbit.target : new Vector3(position.x, position.y, position.z));
  shafts.aim(camera, atmosphere.visibleSun, WEATHER[time].glow.shafts);
  ground.blades.follow(camera.position, { seconds: elapsedSeconds, breeze, veer: veerAt(elapsedSeconds, visitSeed) });
  buildings.follow(isOverhead ? orbit.target : camera.position);
  signs.follow(camera.position);
  shopNames.follow(camera.position);
  updateMinimap({ x: position.x, z: position.z, heading: gaze.heading });
  water.advance(seconds);
  for (const child of moving) child.updateMatrixWorld();
  growRest();
  composer.render();
});
requestAnimationFrame(loading.finish);
