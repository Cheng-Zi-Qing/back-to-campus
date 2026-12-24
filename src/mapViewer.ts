import { Color, HalfFloatType, PerspectiveCamera, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderTarget } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { N8AOPass } from "n8ao";
import { blocksWalkers } from "./world/buildings/raised";
import { createWindowLights } from "./architecture/windowLights";
import { createAtmosphere } from "./atmosphere/atmosphere";
import type { TimeOfDay } from "./atmosphere/atmosphere";
import { createSunShafts } from "./atmosphere/sunShafts";
import { requirePresent } from "./invariant";
import { createRandomStreams } from "./random";
import { createRenderer } from "./renderer";
import { stepWalker } from "./walk/walker";
import type { WalkerPosition } from "./walk/walker";
import { createBridges, readDecks } from "./world/bridges";
import { createBuildings } from "./world/buildings/createBuildings";
import { createRoofs } from "./world/buildings/flatRoofs";
import { createGround } from "./world/ground";
import { createHeightGrid } from "./world/heightGrid";
import { createLamps } from "./world/lamps";
import { loadMapPackage, MapMissingError } from "./world/mapPackage";
import type { Place } from "./world/mapPackage";
import { createPlaceMenu } from "./app/placeMenu";
import { loadLandmarks, schoolIdFrom } from "./app/schoolLandmarks";
import { createSigns, signRings } from "./world/signs/createSigns";
import { createShopNames } from "./world/signs/shopNames";
import { placeSigns } from "./world/signs/placeSigns";
import { createQuays, quayDecks } from "./world/quays";
import { loadMemories, withMemories } from "./world/memories";
import { createShoreRocks } from "./world/shoreRocks";
import { createStairs, planStairs } from "./world/stairs";
import { createStreets } from "./world/streets/createStreets";
import { createWalkWorld, withWater } from "./world/surface";
import { createTrees } from "./world/trees";
import { createWaterSurface } from "./world/water";
import "./style.css";

const BLOOM_STRENGTH = { day: 0.03, sunset: 0.14 } as const;
const WINDOW_GLOW = 0.62;
const EYE_HEIGHT = 1.7;
const LOOK_SPEED = 0.0032;
const MAX_FRAME_SECONDS = 0.05;

const schoolId = schoolIdFrom(window.location.search);
function explainMissingMap(error: unknown): never {
  if (error instanceof MapMissingError) requirePresent(document.querySelector<HTMLElement>("#school"), "#school element").textContent = `还没有地图：先运行 pnpm school ${schoolId}`;
  throw error;
}
const [map, crafted, memories] = await Promise.all([loadMapPackage(schoolId).catch(explainMissingMap), loadLandmarks(schoolId), loadMemories(schoolId)]);
const { summary } = map;
document.title = `${summary.name} · ${document.title}`;
requirePresent(document.querySelector<HTMLElement>("#school"), "#school element").textContent = summary.name;
const terrain = createHeightGrid(summary.areaMeters, map.terrain);
const roofs = createHeightGrid(summary.areaMeters, map.roofs);
const streamOf = createRandomStreams(1847);
const decks = readDecks(summary, terrain);
const stairs = createStairs(planStairs(summary, terrain.heightAt));
const signSpots = placeSigns(summary, terrain.heightAt);
const walkWorld = withWater(createWalkWorld(terrain, [...summary.buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)), ...[...crafted.walls, ...signRings(signSpots)].map((ring) => ({ ring }))], [...decks, ...crafted.decks, ...quayDecks(summary.quays)]), summary.waterLevel);
const signs = createSigns(signSpots, summary.signColors, terrain.heightAt);
const aerial = await new TextureLoader().loadAsync(map.aerialUrl);
aerial.colorSpace = SRGBColorSpace;

const renderer = createRenderer(requirePresent(document.querySelector<HTMLElement>("#stage"), "#stage element"));
const scene = new Scene();
const camera = new PerspectiveCamera(58, 1, 0.2, 4000);
camera.rotation.order = "YXZ";
const atmosphere = createAtmosphere(scene, renderer, streamOf("sky"));
const WATER_BODY_LIGHT = { day: new Color(1, 1, 1), sunset: new Color(0.42, 0.3, 0.36) } as const;
const LEAF_GLOW = { day: 2.4, sunset: 0.8 } as const;
const leafLight = { direction: atmosphere.visibleSun, color: new Color(), wind: { value: 0 } };
const windowLights = createWindowLights();
const lamps = createLamps(summary, terrain);
const roofSource = { roofs, aerial, aerialMeters: summary.aerialMeters };
const ordinary = summary.buildings.filter(({ isLandmark }) => !isLandmark);
const shopNames = createShopNames(ordinary, terrain.heightAt);
const halls = summary.buildings.filter(({ isLandmark, id }) => isLandmark && !crafted.withOwnRoof.has(id)).map((hall) => ({ ...hall, isRoofMeasured: false }));
const [landmarks, ground, buildings, trees] = await Promise.all([
  crafted.create(summary.buildings, terrain, streamOf),
  createGround(map, terrain, streamOf("ground")),
  createBuildings(ordinary, { ...roofSource, terrain, windowLights }, streamOf("building surfaces")),
  createTrees([...summary.trees, ...crafted.plants], { terrain, streamOf, leafLight }),
]);
const water = createWaterSurface(summary, { terrain, surfaces: ground.surfaces }, streamOf("river"));
scene.add(ground.group, ground.blades.mesh, buildings.group, createRoofs(halls, roofSource), trees, createBridges(decks), lamps.group, signs.group, shopNames.group, stairs, createQuays(summary.quays, { waterLevel: summary.waterLevel, paving: ground.material, concrete: ground.concrete }), createShoreRocks(summary.rocks, { groundAt: terrain.heightAt, waterLevel: summary.waterLevel }, streamOf("shore rocks")));
windowLights.addToBuildings(landmarks);
scene.add(landmarks, water.mesh, createStreets(summary, { terrain, groundMaterial: ground.material, concrete: ground.concrete }));

const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const occlusion = new N8AOPass(scene, camera, 1, 1);
Object.assign(occlusion.configuration, { aoRadius: 2.2, distanceFalloff: 0.6, intensity: 2.4, gammaCorrection: false, halfRes: true });
composer.addPass(occlusion);
const shafts = createSunShafts();
const bloom = new UnrealBloomPass(new Vector2(1, 1), BLOOM_STRENGTH.sunset, 0.75, 1.6);
composer.addPass(shafts.pass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass());

let position: WalkerPosition = { x: 0, y: 0, z: 0 };
let look = { heading: 0, pitch: 0 };
let time: TimeOfDay = "sunset";
let isOverhead = false;
const held = new Set<string>();
const WALK_KEYS: ReadonlySet<string> = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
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
  position = { x, y: walkWorld.surfaceAt(x, z, Number.POSITIVE_INFINITY), z };
  look = { heading, pitch };
}

async function changeTime(next: TimeOfDay): Promise<void> {
  time = next;
  await atmosphere.setTime(next);
  const isSunset = next === "sunset";
  water.setSun({ direction: atmosphere.visibleSun, color: atmosphere.sun.color.clone().multiplyScalar(isSunset ? 3.4 : 1.2), bodyLight: WATER_BODY_LIGHT[next] });
  leafLight.color.copy(atmosphere.sun.color).multiplyScalar(isSunset ? LEAF_GLOW.sunset : LEAF_GLOW.day);
  bloom.strength = isSunset ? BLOOM_STRENGTH.sunset : BLOOM_STRENGTH.day;
  lamps.setGlow(isSunset ? 1.7 : 0.15);
  windowLights.setGlow(isSunset ? WINDOW_GLOW : 0);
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
  held.add(event.code);
  if (event.repeat) return;
  if (event.code === "KeyM" || (isOverhead && WALK_KEYS.has(event.code))) toggleOverhead();
  if (event.code !== "Space") return;
  event.preventDefault();
  void changeTime(time === "day" ? "sunset" : "day");
});
renderer.domElement.addEventListener("pointermove", ({ buttons, movementX, movementY }) => {
  if (isOverhead || buttons === 0) return;
  const pitch = Math.min(1.3, Math.max(-1.2, look.pitch + movementY * LOOK_SPEED));
  look = { heading: look.heading + movementX * LOOK_SPEED, pitch };
});

const axis = (positive: readonly string[], negative: readonly string[]): number =>
  Number(positive.some((code) => held.has(code))) - Number(negative.some((code) => held.has(code)));

function walk(seconds: number): void {
  const input = {
    forward: axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
    right: axis(["KeyD"], ["KeyA"]),
    heading: look.heading,
    isRunning: held.has("ShiftLeft") || held.has("ShiftRight"),
    seconds,
  };
  look = { ...look, heading: look.heading + axis(["ArrowLeft"], ["ArrowRight"]) * seconds * 1.6 };
  position = stepWalker(position, input, walkWorld);
  camera.position.set(position.x, position.y + EYE_HEIGHT, position.z);
  camera.rotation.set(look.pitch, look.heading, 0);
}

fitWindow();
const visit = (place: Pose): void => {
  if (isOverhead) toggleOverhead();
  goTo(place);
};
createPlaceMenu(requirePresent(document.querySelector<HTMLElement>("#places"), "#places element"), withMemories(summary.places, memories), visit);
visit(poseFromAddress() ?? requirePresent(summary.places[0], "first place"));
window.addEventListener("hashchange", () => {
  const pose = poseFromAddress();
  if (pose !== undefined) visit(pose);
});
await changeTime(time);
let previous = performance.now();
let elapsedSeconds = 0;
renderer.setAnimationLoop((now) => {
  const seconds = Math.min(MAX_FRAME_SECONDS, (now - previous) / 1000);
  previous = now;
  if (isOverhead) orbit.update();
  else walk(seconds);
  elapsedSeconds += seconds;
  leafLight.wind.value = elapsedSeconds;
  atmosphere.update(isOverhead ? orbit.target : new Vector3(position.x, position.y, position.z), elapsedSeconds);
  shafts.aim(camera, atmosphere.visibleSun, time === "sunset" ? 0.35 : 0);
  ground.blades.follow(camera.position, elapsedSeconds);
  buildings.follow(isOverhead ? orbit.target : camera.position);
  signs.follow(camera.position);
  shopNames.follow(camera.position);
  water.advance(seconds);
  composer.render();
});
