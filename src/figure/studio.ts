import { Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { elementOn } from "../app/pageElements";
import { allowDrawnShading } from "../look/drawnShading";
import { dressIn } from "../look/dressing";
import type { Look } from "../look/look";
import { createPicture } from "../look/picture";
import { createSkies, loadDaySky } from "../look/skies";
import type { TimeOfDay } from "../atmosphere/weather";
import { createRenderer } from "../renderer";
import manBody from "./bodies/man.json";
import { CLOTHES, createBody } from "./body";
import type { Clothes } from "./body";
import { createFigure } from "./figure";
import type { Figure } from "./figure";
import { ACTS, createRehearsal } from "./rehearsal";
import type { Act } from "./rehearsal";

type Words = readonly [en: string, zh: string];
type Close = keyof typeof CLOSE_UPS;
const ACT_NAMES: Readonly<Record<Act, Words>> = { stand: ["Stand", "站"], stroll: ["Stroll", "慢走"], walk: ["Walk", "走"], skate: ["Skate", "滑板"], carve: ["Carve", "转弯"], hover: ["Hover", "悬停"], fly: ["Fly", "前飞"], soar: ["Soar", "滑翔"], jump: ["Jump", "跳"] };
const CLOSE_UPS = { whole: { words: ["Whole", "全身"], height: 0.95, away: 4.2 }, head: { words: ["Head", "头"], height: 1.63, away: 1.05 }, back: { words: ["Chest", "上身"], height: 1.25, away: 1.9 }, hands: { words: ["Hands", "手"], height: 0.95, away: 1.35 }, shoes: { words: ["Shoes", "鞋"], height: 0.16, away: 1.2 } } as const;
const COLOR_NAMES: Readonly<Partial<Record<keyof Clothes, Words>>> = {
  cap: ["Cap", "帽子"], shades: ["Sunglasses", "墨镜"], hair: ["Hair", "头发"], shirt: ["T-shirt", "短袖"], print: ["Lettering", "印字"], shorts: ["Shorts", "短裤"], side: ["Side stripe", "侧条"], stripe: ["Gold accents", "金色点缀"], sock: ["Socks", "袜子"], shoe: ["Shoes", "鞋面"], sole: ["Soles", "鞋底"], skin: ["Skin", "肤色"],
};
type Build = "present" | "human";
const BUILD_NAMES: Readonly<Record<Build, Words>> = { present: ["Now: built by hand", "现在：手工堆的"], human: ["New: a human body", "新：真人体型"] };
const BESIDE = 0.75;
const BESIDE_VIEW = new Vector3(3.6, 1.5, -4.4);
const ALONE_VIEW = new Vector3(1.6, 1.35, -3.6);
const OVER_HEAD = 2.02;
const KEPT = "figureStudioCap";
const MOST_SECONDS = 0.05;
const SLOW = 0.25;
const TURNS = 0.5;
const FLOOR = { size: 400, color: 0x9b978c } as const;

const isChinese = window.navigator.language.startsWith("zh");
const say = ([en, zh]: Words): string => (isChinese ? zh : en);
const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

let clothes: Clothes = { ...CLOTHES, ...(JSON.parse(window.localStorage.getItem(KEPT) ?? "{}") as Partial<Clothes>) };
let look: Look = "real";
let time: TimeOfDay = "day";
let isSlow = false;
let isTurning = false;
let isBeside = new URLSearchParams(window.location.search).has("beside");
const isHuman = new URLSearchParams(window.location.search).has("human");
let act: Act = isBeside ? "walk" : "stand";

const renderer = createRenderer(elementOn("#stage"));
const scene = new Scene();
const camera = new PerspectiveCamera(32, 1, 0.05, 4000);
allowDrawnShading();
const skies = createSkies(renderer, { scene, day: await loadDaySky(), visitSeed: 1 });
const picture = createPicture(renderer, { scene, camera });
picture.fitWindow();
window.addEventListener("resize", picture.fitWindow);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.minDistance = 0.4;
orbit.maxDistance = 12;
orbit.enableDamping = true;

const floor = new Mesh(new PlaneGeometry(FLOOR.size, FLOOR.size).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: FLOOR.color, roughness: 0.95 }));
floor.receiveShadow = true;
floor.material.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xz;");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vSpot;")
    .replace("#include <color_fragment>", "vec2 toLine = abs(fract(vSpot - 0.5) - 0.5) / fwidth(vSpot);\ndiffuseColor.rgb *= mix(0.8, 1.0, clamp(min(toLine.x, toLine.y), 0.0, 1.0));");
};
scene.add(floor);

const rehearse = createRehearsal();
let figures = raiseAll();
let followed = new Vector3();

type Raised = Readonly<{ figure: Figure; aside: number; label: HTMLElement }>;

function raise(build: Build, aside: number): Raised {
  const figure = createFigure(() => 0, { clothes, body: createBody(clothes, { flesh: build === "human" ? manBody : undefined }) });
  dressIn(look, figure.group);
  scene.add(figure.group);
  const label = Object.assign(document.createElement("div"), { className: "label", textContent: say(BUILD_NAMES[build]) });
  label.hidden = !isBeside;
  document.body.append(label);
  return { figure, aside, label };
}

function raiseAll(): readonly Raised[] {
  return isBeside ? [raise("present", -BESIDE), raise("human", BESIDE)] : [raise(isHuman ? "human" : "present", 0)];
}

function raiseAgain(): void {
  for (const { figure, label } of figures) {
    scene.remove(figure.group);
    label.remove();
  }
  figures = raiseAll();
}

function changeColor(name: keyof Clothes, color: number): void {
  clothes = { ...clothes, [name]: color };
  window.localStorage.setItem(KEPT, JSON.stringify(clothes));
  raiseAgain();
}

function setTime(next: TimeOfDay): void {
  time = next;
  if (next === "sunset") void skies.prepareSunset().then(() => skies.atmosphere.setTime(time, look));
  else skies.atmosphere.setTime(next, look);
}

function setLook(next: Look): void {
  look = next;
  dressIn(look, scene);
  picture.drawnGrade.enabled = look === "drawn";
  setTime(time);
}

function goNear(close: Close): void {
  const { height, away } = CLOSE_UPS[close];
  const from = camera.position.clone().sub(orbit.target).setY(0).normalize().multiplyScalar(away);
  orbit.target.copy(followed).add(new Vector3(0, height, 0));
  camera.position.copy(orbit.target).add(from).add(new Vector3(0, away * 0.12, 0));
}

function button(row: string, { words, press, isOn = () => false }: Readonly<{ words: Words; press: () => void; isOn?: () => boolean }>): void {
  const made = Object.assign(document.createElement("button"), { type: "button", textContent: say(words) });
  made.addEventListener("click", press);
  elementOn(row).append(made);
  shownStates.push(() => made.setAttribute("aria-pressed", String(isOn())));
}
const shownStates: (() => void)[] = [];

for (const name of ACTS) button("#acts", { words: ACT_NAMES[name], press: () => { act = name; }, isOn: () => act === name });
button("#acts", { words: ["Slow", "慢放"], press: () => { isSlow = !isSlow; }, isOn: () => isSlow });
for (const name of Object.keys(CLOSE_UPS) as Close[]) button("#views", { words: CLOSE_UPS[name].words, press: () => goNear(name) });
button("#views", { words: ["Side by side", "新旧并排"], press: () => { isBeside = !isBeside; raiseAgain(); }, isOn: () => isBeside });
button("#views", { words: ["Turn", "自动转"], press: () => { isTurning = !isTurning; }, isOn: () => isTurning });
button("#views", { words: ["Drawn", "手绘"], press: () => setLook(look === "drawn" ? "real" : "drawn"), isOn: () => look === "drawn" });
button("#views", { words: ["Sunset", "晚霞"], press: () => setTime(time === "day" ? "sunset" : "day"), isOn: () => time === "sunset" });

for (const [name, words] of Object.entries(COLOR_NAMES) as [keyof Clothes, Words][]) {
  const input = Object.assign(document.createElement("input"), { type: "color", value: hex(clothes[name]) });
  input.addEventListener("input", () => changeColor(name, Number.parseInt(input.value.slice(1), 16)));
  const label = document.createElement("label");
  label.append(say(words), input);
  elementOn("#colors").append(label);
}
button("#colors", { words: ["Copy colors", "复制配色"], press: () => void window.navigator.clipboard.writeText(Object.entries(clothes).map(([name, color]) => `${name} ${hex(color)}`).join("\n")) });
button("#colors", { words: ["Back to the first colors", "恢复原色"], press: () => { window.localStorage.removeItem(KEPT); window.location.reload(); } });

camera.position.copy(isBeside ? BESIDE_VIEW : ALONE_VIEW);
orbit.target.set(0, 0.95, 0);
setLook("real");
let before = performance.now();
renderer.setAnimationLoop((now) => {
  const seconds = Math.min(MOST_SECONDS, (now - before) / 1000) * (isSlow ? SLOW : 1);
  before = now;
  const { motion, spot, heading } = rehearse(act, seconds);
  const place = new Vector3(spot.x, motion.way === "hawk" ? spot.y : 0, spot.z);
  const shift = place.clone().sub(followed);
  camera.position.add(shift);
  orbit.target.add(shift);
  followed = place;
  floor.position.set(Math.round(spot.x), 0, Math.round(spot.z));
  orbit.autoRotate = isTurning;
  orbit.autoRotateSpeed = TURNS * 6;
  orbit.update();
  skies.atmosphere.update(new Vector3(spot.x, spot.y, spot.z), camera.position);
  for (const { figure, aside, label } of figures) {
    figure.follow({ motion, spot: { ...spot, x: spot.x + aside }, heading, seconds }, skies.atmosphere.sun);
    const above = new Vector3(spot.x + aside, spot.y + OVER_HEAD, spot.z).project(camera);
    label.style.translate = `calc(${((above.x + 1) / 2) * window.innerWidth}px - 50%) ${((1 - above.y) / 2) * window.innerHeight}px`;
  }
  for (const show of shownStates) show();
  picture.draw();
});
document.body.dataset["ready"] = "yes";
