import { Color, PerspectiveCamera, Scene, Vector3 } from "three";
import type { Object3D } from "three";
import { asksFor, poseFrom } from "./app/address";
import { breathe } from "./app/breathe";
import { createControls } from "./app/controls";
import { createDreaming } from "./app/dreaming";
import { openingFor, seesCrowd } from "./app/firstOpening";
import { createSpeaker, translatePage } from "./app/language";
import { createLoadingNote } from "./app/loadingNote";
import { elementOn, onPress } from "./app/pageElements";
import { createCamera } from "./app/photo";
import { loadFirstLandmarks, schoolIdFrom } from "./app/schoolLandmarks";
import { createSoundButton } from "./app/soundButton";
import { tellVisits } from "./app/visitsLine";
import { createWayfinding } from "./app/wayfinding";
import { settleByDistance, teachLayerDepth } from "./architecture/layerDepth";
import { DEPTH } from "./architecture/stackedDepth";
import { askForFirstPictures, askForSky } from "./assets/firstPictures";
import { picturesArrived } from "./assets/loadPicture";
import { loadLeafPhotos } from "./assets/trees/leafTextures";
import { breezeAt, veerAt } from "./atmosphere/breeze";
import { requirePresent } from "./invariant";
import { allowDrawnShading } from "./look/drawnShading";
import { dressIn } from "./look/dressing";
import { createLighting } from "./look/lighting";
import { lookFrom } from "./look/look";
import { createLookButton } from "./look/lookButton";
import { createPicture } from "./look/picture";
import { createSkies, loadDaySky } from "./look/skies";
import { createWardrobe } from "./look/wardrobe";
import { warmUp } from "./look/warmUp";
import { CAMPUS_SEED, createRandomStreams } from "./random";
import { createRenderer } from "./renderer";
import { createCampusSound } from "./sound/campusSound";
import { createTravel } from "./walk/travel";
import { createViewpoint } from "./walk/viewpoint";
import type { WalkerPosition } from "./walk/walker";
import { planCampus } from "./world/campusPlan";
import { raiseCampus } from "./world/campusScene";
import { loadMapPackage, MapMissingError, picturesOf } from "./world/mapPackage";
import { loadMemories } from "./world/memories";
import { createRestOfCampus } from "./world/restOfCampus";
import { workAhead } from "./world/workAhead";
import "./style.css";

const FIRST_VIEW_METERS = 120;
const GROWTH_MS_PER_FRAME = 30;
const GROWTH_MS_WHILE_DREAMING = 4;
const FIELD_OF_VIEW = 58;
const FARTHEST_METERS = 4000;
const MAX_FRAME_SECONDS = 0.05;
const MAX_DREAM_FRAME_SECONDS = 0.25;

const { search } = window.location;
const schoolId = schoolIdFrom(search);
const speaker = createSpeaker(window.localStorage);
const lookButton = createLookButton(elementOn("#look"), { first: lookFrom(search), schoolId, speaker });
const { look } = lookButton;
speaker.onChange(() => translatePage(document, speaker));
onPress(elementOn("#language"), speaker.toggle);
const opening = openingFor(schoolId);
const loading = createLoadingNote(elementOn("#loading"), { say: speaker.say, schoolId });
for (const trouble of ["error", "unhandledrejection"] as const) window.addEventListener(trouble, loading.fail);
function explainMissingMap(error: unknown): never {
  loading.finish();
  opening?.cancel();
  if (error instanceof MapMissingError) elementOn("#school").textContent = `${speaker.say("missingMap")} ${schoolId}`;
  throw error;
}

askForSky(look());
const mapPackage = loadMapPackage(schoolId, (summary) => void workAhead(summary));
const arriving = Promise.all([mapPackage.catch(explainMissingMap), loadFirstLandmarks(schoolId, { isAtStart: poseFrom(window.location.hash) === undefined && !asksFor(search, "inspect") && !asksFor(search, "film") }), loadMemories(schoolId)]);
loadLeafPhotos().catch(() => undefined);
void mapPackage.then(() => askForFirstPictures(picturesOf(schoolId)), () => undefined);
teachLayerDepth();
const renderer = createRenderer(elementOn("#stage"));
const scene = new Scene();
const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, DEPTH.near, FARTHEST_METERS);
camera.rotation.order = "YXZ";
const visitSeed = Math.floor(performance.timeOrigin);
const day = await loadDaySky();
allowDrawnShading();
const skies = createSkies(renderer, { scene, day, visitSeed });
const { atmosphere } = skies;

const [map, crafted, memories] = await arriving;
const { summary } = map;
const nameTab = (): void => { document.title = `${summary.name} · ${speaker.say("title")}`; };
nameTab();
speaker.onChange(nameTab);
elementOn("#school").textContent = summary.name;
await loading.show("layingGround");
const plan = planCampus(map, crafted);
const streamOf = createRandomStreams(CAMPUS_SEED);
if (look() === "drawn") await skies.prepareDrawn();
await loading.show("raisingBuildings");
const leafLight = { direction: atmosphere.visibleSun, color: new Color(), wind: { value: 0 }, breeze: { value: 0 } };
const settle = renderer.capabilities.reversedDepthBuffer ? settleByDistance : (): void => undefined;
const campus = await raiseCampus({ map, plan, crafted, streamOf, leafLight }, { scene, look, settle, hasCrowd: seesCrowd(opening) });
await loading.show("drawingFirstView");

const picture = createPicture(renderer, { scene, camera });
const lighting = createLighting(skies, { ...campus, leafLight, bloom: picture.bloom }, look);
renderer.domElement.addEventListener("webglcontextrestored", () => {
  atmosphere.rebakeLight();
  void lighting.again();
});
window.addEventListener("resize", picture.fitWindow);
const travel = createTravel(plan.walkWorld, plan.volumes.topAt);
const controls = createControls({ page: window, stage: renderer.domElement, isBusy: () => wayfinding.isAtlasOpen() }, {
  atlas: () => wayfinding.openAtlas(), language: speaker.toggle, look: () => void wardrobe.change(), photo: () => void takePhoto(), sound: () => toggleSound(), time: () => void lighting.other(), view: () => viewpoint.other(),
});
const viewpoint = createViewpoint(camera, { travel, controls });
picture.fitWindow();
const wayfinding = createWayfinding({ map, plan, memories }, { viewpoint, letGo: controls.letGo, look, speaker });
const wardrobe = createWardrobe({ button: lookButton, picture, skies, lighting, trees: campus.trees, plantTrees: campus.plantTrees, pose: viewpoint.pose });
window.addEventListener("pageshow", ({ persisted }) => { if (persisted) window.location.reload(); });
const sound = createCampusSound(window.localStorage);
const toggleSound = createSoundButton(elementOn("#sound"), { sound, speaker });
const takePhoto = createCamera({ canvas: renderer.domElement, print: elementOn("#print"), draw: picture.draw, caption: () => ({ school: summary.name, place: wayfinding.nameHere(), takenAt: new Date() }) });
onPress(elementOn("#view"), viewpoint.other);
onPress(elementOn("#camera"), () => void takePhoto());
viewpoint.goTo(poseFrom(window.location.hash) ?? crafted.start ?? requirePresent(summary.places[0], "first place"));
window.addEventListener("hashchange", () => {
  const pose = poseFrom(window.location.hash);
  if (pose !== undefined) viewpoint.goTo(pose);
});

await wardrobe.dress();
await breathe();
await campus.growth.growNearby(viewpoint.position(), { meters: FIRST_VIEW_METERS, milliseconds: GROWTH_MS_PER_FRAME, breathe });
scene.updateMatrixWorld();
await breathe();
await picturesArrived();
await warmUp(renderer, { scene, camera, target: picture.composer.renderTarget1, pictures: [campus.aerial, campus.ground.cover, campus.ground.surfaces] });
scene.matrixWorldAutoUpdate = false;
const rest = createRestOfCampus({ map, plan, crafted, campus, picture, skies, travel, viewpoint, look, random: streamOf("figure"), streamOf, hasFigure: !asksFor(search, "inspect") && !asksFor(search, "film") && !asksFor(search, "eyes") });
if (asksFor(search, "inspect")) {
  const { openInspector } = await import("./inspect/openInspector");
  Object.assign(window, { campusInspector: openInspector({ plan, crafted, campus, picture, skies, rest, viewpoint }) });
}

const { ground, buildings, signs, shopNames, planner, water } = campus;
const still = new Set<Object3D>([ground.group, buildings.group, campus.trees, campus.grown]);
const moving = scene.children.filter((child) => !still.has(child));
let elapsedSeconds = 0;
function moveWorld(seconds: number, shaded: WalkerPosition): void {
  elapsedSeconds += seconds;
  const breeze = breezeAt(elapsedSeconds, visitSeed);
  leafLight.wind.value = elapsedSeconds;
  leafLight.breeze.value = breeze;
  sound.follow(breeze);
  skies.blow(elapsedSeconds);
  if (look() === "drawn") skies.drawn()?.seeFrom(camera.position.y - plan.terrain.heightAt(camera.position.x, camera.position.z));
  atmosphere.update(new Vector3(shaded.x, shaded.y, shaded.z), camera.position);
  picture.shafts.aim(camera, atmosphere.visibleSun, lighting.shaftsNow());
  ground.blades.follow(camera, { seconds: elapsedSeconds, breeze, veer: veerAt(elapsedSeconds, visitSeed) });
  planner.follow(camera.position, camera.fov / FIELD_OF_VIEW);
  buildings.follow(camera.position);
  rest.follow(seconds);
  for (const plates of [signs, shopNames]) {
    plates.follow(camera.position);
    dressIn(look(), plates.group);
  }
  wayfinding.follow();
  water.advance(seconds);
  for (const child of moving) child.updateMatrixWorld();
}

const dream = createDreaming({ crowd: campus.crowd, sound, viewpoint, random: streamOf("cheers") });
let previous = performance.now();
renderer.setAnimationLoop((now) => {
  const passed = (now - previous) / 1000;
  const seconds = Math.min(MAX_FRAME_SECONDS, passed);
  previous = now;
  if (opening?.isPlaying()) dream(opening, Math.min(MAX_DREAM_FRAME_SECONDS, passed));
  else viewpoint.walk(seconds);
  moveWorld(seconds, viewpoint.position());
  rest.grow(opening?.isPlaying() ? GROWTH_MS_WHILE_DREAMING : GROWTH_MS_PER_FRAME);
  picture.draw();
});

if (asksFor(search, "film")) {
  const { createFilmSet } = await import("./inspect/filmSet");
  Object.assign(window, { campusFilm: createFilmSet({
    groundAt: (x, z) => plan.walkWorld.surfaceAt(x, z, Number.POSITIVE_INFINITY),
    stop: () => renderer.setAnimationLoop(null),
    changeTime: lighting.change,
    restart: () => { elapsedSeconds = 0; },
    random: streamOf("cheers"),
    eyelids: elementOn("#eyelids"),
    draw: ({ eye, heading, pitch, step, shaded }) => {
      camera.position.set(eye.x, eye.y, eye.z);
      camera.rotation.set(pitch, heading, 0);
      moveWorld(step, shaded);
      campus.crowd?.show({ seconds: elapsedSeconds, presence: 1 });
      picture.draw();
    },
  }) });
}
if (opening === undefined) requestAnimationFrame(loading.finish);
else {
  opening.whenTouched(loading.finish);
  await loading.show("openEyes");
}
await tellVisits(schoolId, speaker);
