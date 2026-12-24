import { isKeyOf } from "./app/keys";
import { DoubleSide, Group, HalfFloatType, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, SRGBColorSpace } from "three";
import type { BufferGeometry, Material } from "three";
import { createSampleGround } from "./sampleGround";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { N8AOPass } from "n8ao";
import { createScannedStone, loadScannedStone } from "./architecture/scannedStone";
import type { BakedLight, GrainControl } from "./architecture/scannedStone";
import { createReflectingGlass } from "./architecture/treeReflection";
import { loadSkyPicture } from "./atmosphere/skyPanorama";
import { createAtmosphere } from "./atmosphere/atmosphere";
import { WEATHER } from "./atmosphere/weather";
import type { TimeOfDay } from "./atmosphere/weather";
import reference from "../schools/ui/references/jessup_corner.json";
import { pointInPhoto, standAtPhoto } from "./photoCamera";
import type { PhotoCrop, PhotoShot } from "./photoCamera";
import { requirePresent } from "./invariant";
import { createSeededRandom } from "./random";
import { createRenderer } from "./renderer";
import { APPROVED_STONE_TUNING, GRAIN_DEPTH_RANGE, GRAIN_SIZE_RANGE, parseStoneTuning } from "./stoneTuning";
import type { StoneTuning } from "./stoneTuning";
import "./style.css";

const HALL_TURN = (-95 * Math.PI) / 180;
const GROUND_SHIFT = -9;
const OPEN_FIELD_OF_VIEW = 51.9;
const STONE_TINT = 0xddd2ba;
const SHADOW_REACH = 13;
const SHADOW_PIXELS = 8192;
const BOUNCE_STRENGTH = 2;
const SHARP_PIXEL_RATIO = 2;
const renderer = createRenderer(requirePresent(document.querySelector<HTMLElement>("#stage"), "#stage element"));
const scene = new Scene();
const camera = new PerspectiveCamera(51.9, 1, 0.05, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = Math.PI * 0.62;
const random = createSeededRandom(1847);
const [day, sunset] = await Promise.all([loadSkyPicture(WEATHER.day.sky.url, SRGBColorSpace), loadSkyPicture(WEATHER.sunset.sky.url, SRGBColorSpace)]);
const atmosphere = createAtmosphere(scene, renderer, { day, sunset });
const light: BakedLight = { bounce: { value: BOUNCE_STRENGTH }, time: { value: 0 } };
const TUNING_ROUTE = "/tuning/stone";
const tuning = await loadTuning();
const grain: GrainControl = { size: { value: tuning.grainSize }, depth: { value: tuning.grainDepth } };
renderer.setPixelRatio(Math.min(window.devicePixelRatio, SHARP_PIXEL_RATIO));
const [stone, model] = await Promise.all([loadScannedStone(), new GLTFLoader().loadAsync("/samples/hall_corner.glb")]);

const fittings = {
  frame: new MeshStandardMaterial({ color: 0xcfc69c, roughness: 0.5 }),
  unit: new MeshStandardMaterial({ color: 0xe9e9e4, roughness: 0.45 }),
  grille: new MeshStandardMaterial({ color: 0x5d615f, roughness: 0.7 }),
  glass: createReflectingGlass(random),
  blind: new MeshStandardMaterial({ color: 0xb9b4a2, roughness: 0.75 }),
  room: new MeshBasicMaterial({ color: 0x0b0d0e, side: DoubleSide }),
};
const site = new Group();
const ground = await createSampleGround(random);
ground.position.x = GROUND_SHIFT;
site.add(modelGroup(light), ground);
site.rotation.y = HALL_TURN;
site.updateMatrixWorld();
scene.add(site);

async function loadTuning(): Promise<StoneTuning> {
  if (!import.meta.env.DEV) return APPROVED_STONE_TUNING;
  const response = await fetch(TUNING_ROUTE);
  return (response.ok ? parseStoneTuning(await response.text()) : null) ?? APPROVED_STONE_TUNING;
}

async function saveTuning(): Promise<void> {
  const chosen: StoneTuning = { grainSize: grain.size.value, grainDepth: grain.depth.value };
  const isSaved = await fetch(TUNING_ROUTE, { method: "POST", body: JSON.stringify(chosen) }).then(({ ok }) => ok, () => false);
  saveNote.textContent = isSaved ? "已保存" : "没有保存成功";
}

function modelGroup(baked: BakedLight): Group {
  const wall = createScannedStone(stone, { tint: STONE_TINT, baked, grain, hasTones: true });
  wall.shadowSide = DoubleSide;
  const mortar = createScannedStone(stone, { tint: 0x3f3831, baked, grain, hasTones: true });
  const look: Readonly<Record<string, Material>> = { ...fittings, stone: wall, backing: mortar };
  const group = new Group();
  model.scene.traverse((part) => {
    if (part instanceof Mesh) group.add(shadowed(new Mesh(part.geometry as BufferGeometry, requirePresent(look[part.name], `material for ${part.name}`))));
  });
  return group;
}

function shadowed(mesh: Mesh): Mesh {
  mesh.castShadow = mesh.material !== fittings.glass;
  mesh.receiveShadow = true;
  return mesh;
}

const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const occlusion = new N8AOPass(scene, camera, 1, 1);
Object.assign(occlusion.configuration, { aoRadius: 0.6, distanceFalloff: 0.6, intensity: 2, gammaCorrection: false });
composer.addPass(occlusion);
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass());

const SLIDERS = [
  { label: "颗粒大小", ...GRAIN_SIZE_RANGE, control: grain.size },
  { label: "颗粒深浅", ...GRAIN_DEPTH_RANGE, control: grain.depth },
] as const;
const panel = requirePresent(document.querySelector<HTMLElement>("#grain"), "#grain element");
for (const { label, min, max, control } of SLIDERS) {
  const row = document.createElement("label");
  const input = document.createElement("input");
  const readout = document.createElement("output");
  Object.assign(input, { type: "range", min: String(min), max: String(max), step: "0.05", value: String(control.value) });
  readout.value = control.value.toFixed(2);
  input.addEventListener("input", () => {
    control.value = input.valueAsNumber;
    readout.value = input.valueAsNumber.toFixed(2);
  });
  if (import.meta.env.DEV) input.addEventListener("change", () => { void saveTuning(); });
  row.append(label, input, readout);
  panel.append(row);
}
const saveNote = document.createElement("small");
saveNote.textContent = import.meta.env.DEV ? "松手后自动保存" : "";
panel.append(saveNote);

let time: TimeOfDay = "day";
const menu = requirePresent(document.querySelector<HTMLElement>("#places"), "#places element");

async function changeTime(next: TimeOfDay): Promise<void> {
  time = next;
  await atmosphere.setTime(next);
  light.time.value = next === "sunset" ? 1 : 0;
  document.body.dataset["lighting"] = next;
}
const SHOT: PhotoShot = { size: [reference.size[0] ?? 0, reference.size[1] ?? 0], focal: reference.focal, eye: reference.solved.eye, turn: reference.solved.turn };
const FACADE_DISTANCE = 56;
type Photo = Readonly<{ key: string; label: string; credit: string; source: string; framing: PhotoCrop | null }>;
const PHOTOS: readonly Photo[] = [
  ...reference.views.map(({ key, label, x, y, height }): Photo => ({ key, label, credit: `Jessup Hall · ${reference.photo.credit}`, source: reference.photo.page, framing: { x, y, height } })),
  { key: "stone", label: "对照：石头特写", credit: "Salem Limestone · James St. John · CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Oolitic_limestone_(Salem_Limestone,_Middle_Mississippian;_Bedford,_Indiana,_USA)_1.jpg", framing: null },
];

let shownPhoto: Photo | null = null;
let isAtPhotoSpot = false;

function leavePhotoSpot(): void {
  const framing = shownPhoto?.framing;
  if (!isAtPhotoSpot || !framing) return;
  isAtPhotoSpot = false;
  controls.target.copy(site.localToWorld(pointInPhoto(SHOT, framing, FACADE_DISTANCE)));
  camera.clearViewOffset();
  camera.fov = (2 * Math.atan(framing.height / 2 / SHOT.focal) * 180) / Math.PI;
  fitWindow();
}
controls.addEventListener("start", leavePhotoSpot);

type Point = readonly [number, number, number];
function look(eye: Point, target: Point, fieldOfView: number): void {
  camera.position.copy(site.localToWorld(new Vector3(...eye)));
  controls.target.copy(site.localToWorld(new Vector3(...target)));
  camera.fov = fieldOfView;
}
const photoPanel = requirePresent(document.querySelector<HTMLElement>("#photo"), "#photo element");
const photoImage = requirePresent(photoPanel.querySelector("img"), "photo image");
const photoCredit = requirePresent(photoPanel.querySelector("a"), "photo credit");

function comparePhoto(chosen: Photo | null): void {
  shownPhoto = chosen;
  isAtPhotoSpot = chosen !== null && chosen.framing !== null;
  ground.visible = !isAtPhotoSpot;
  camera.clearViewOffset();
  photoPanel.hidden = chosen === null;
  if (chosen !== null) {
    photoImage.src = `/samples/photos/${chosen.key}.jpg`;
    photoCredit.textContent = chosen.credit;
    photoCredit.href = chosen.source;
    if (chosen.framing === null) look([-1.34, 1.525, 0.17], [-1.38, 1.53, 0], OPEN_FIELD_OF_VIEW);
  } else {
    look([-2, 1.7, 15], [-5, 7, 0], OPEN_FIELD_OF_VIEW);
  }
  for (const button of menu.querySelectorAll("[data-photo]")) button.setAttribute("aria-current", String(button.getAttribute("data-photo") === (chosen?.key ?? "none")));
  fitWindow();
}
for (const photo of [...PHOTOS, null]) {
  const button = document.createElement("button");
  button.textContent = photo?.label ?? "收起照片";
  button.dataset["photo"] = photo?.key ?? "none";
  button.addEventListener("click", () => { comparePhoto(photo); });
  menu.append(button);
}

function fitWindow(): void {
  const width = shownPhoto !== null ? window.innerWidth / 2 : window.innerWidth;
  renderer.setSize(width, window.innerHeight);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, window.innerHeight);
  const aspect = width / window.innerHeight;
  if (isAtPhotoSpot && shownPhoto?.framing) standAtPhoto(camera, site, SHOT, shownPhoto.framing, aspect);
  else camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", fitWindow);
window.addEventListener("keydown", ({ code }) => {
  if (isKeyOf("time", code)) void changeTime(time === "day" ? "sunset" : "day");
});
Object.assign(atmosphere.sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH });
atmosphere.sun.shadow.camera.updateProjectionMatrix();
atmosphere.sun.shadow.normalBias = 0.006;
atmosphere.sun.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
const SHADOW_CENTER = site.localToWorld(new Vector3(-5, 7, 0));
comparePhoto(PHOTOS[0] ?? null);
await changeTime("day");
Object.assign(window, { sampleCamera: { camera, controls, grain } });
renderer.setAnimationLoop((milliseconds) => {
  if (!isAtPhotoSpot) controls.update();
  atmosphere.update(SHADOW_CENTER);
  composer.render();
});
