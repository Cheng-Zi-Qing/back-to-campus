import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3 } from "three";
import type { Material } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGlass, createMetal } from "../architecture/metalAndGlass";
import type { GlassKind, MetalFinish } from "../architecture/metalAndGlass";
import { createWindowGlass } from "../architecture/windowGlass";
import { createAtmosphere } from "../atmosphere/atmosphere";
import { loadSkyPicture } from "../atmosphere/skyPanorama";
import { WEATHER } from "../atmosphere/weather";
import type { TimeOfDay } from "../atmosphere/weather";
import { requirePresent } from "../invariant";
import { createPipeline, createRenderer } from "../renderer";

type Sample = Readonly<{ name: string; rows: readonly Material[] }>;
type Wall = Readonly<{ rows: readonly string[]; samples: readonly Sample[] }>;

const PANEL = { wide: 3.2, high: 2.6, thick: 0.12, pitch: 3.9, rise: 2.9, foot: 0.4 } as const;
const POST = { radius: 0.32, out: 0.75, aside: 1.15 } as const;
const FACING = Math.PI - (WEATHER.day.visibleSun.azimuthDegrees * Math.PI) / 180 + 0.5;
const EYE = { height: 4.2, away: 20 } as const;
const now = (color: number, roughness: number, metalness: number): Material => new MeshStandardMaterial({ color, roughness, metalness });
const metal = (name: string, finish: MetalFinish, { color, before }: Readonly<{ color: number; before: Material }>): Sample =>
  ({ name, rows: [before, createMetal({ finish, color, wear: 0.1 }), createMetal({ finish, color, wear: 0.85 })] });
const glass = (name: string, kind: GlassKind, { color, other, before }: Readonly<{ color: number; other: number; before: Material }>): Sample =>
  ({ name, rows: [before, createGlass({ kind, color }), createGlass({ kind, color: other })] });

const WALLS: Readonly<Record<"metal" | "glass", Wall>> = {
  metal: {
    rows: ["Now", "New, little wear", "New, much wear"],
    samples: [
      metal("Bare steel", "bare", { color: 0xc3c6c8, before: now(0xaeb5b4, 0.45, 0.4) }),
      metal("Brushed aluminum", "brushed", { color: 0xcfd1d2, before: now(0x9aa3a6, 0.55, 0.15) }),
      metal("Painted, dark bronze", "painted", { color: 0x2f2d2b, before: now(0x2f2d2b, 0.55, 0.35) }),
      metal("Painted, red", "painted", { color: 0x8c3a30, before: now(0x8c3a30, 0.6, 0.1) }),
      metal("Weathering steel", "weathered", { color: 0x5a2f28, before: now(0x46302a, 0.75, 0.15) }),
      metal("Old copper", "weathered", { color: 0x6f9a88, before: now(0x5f8576, 0.7, 0.15) }),
    ],
  },
  glass: {
    rows: ["Now", "New", "New, another tint"],
    samples: [
      glass("Clear", "clear", { color: 0x9fb9b6, other: 0x7fa3b8, before: new MeshStandardMaterial({ color: 0x5f8f8c, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false }) }),
      glass("Tinted window", "tinted", { color: 0x24424a, other: 0x3a3630, before: createWindowGlass({ color: 0x24424a }) }),
      glass("Mirror", "mirror", { color: 0x9aa7b4, other: 0x8a7d6a, before: createWindowGlass({ color: 0x8795a6, metalness: 0.45, envMapIntensity: 1.1 }) }),
      glass("Frosted", "frosted", { color: 0xb4cbc8, other: 0xd6dcd8, before: new MeshStandardMaterial({ color: 0xb4cbc8, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0.26 }) }),
      glass("Channel glass", "channel", { color: 0x8fb5ac, other: 0xa9c2a4, before: new MeshStandardMaterial({ color: 0xb7d3b4, roughness: 0.35, emissive: 0x9fc98c, emissiveIntensity: 0.3 }) }),
    ],
  },
};

const element = <Found extends HTMLElement>(id: string): Found => requirePresent(document.querySelector<Found>(`#${id}`), id);
const renderer = createRenderer(element("stage"));
const scene = new Scene();
const camera = new PerspectiveCamera(40, 1, 0.1, 4000);
const pipeline = createPipeline(renderer, scene, camera);
const atmosphere = createAtmosphere(scene, renderer);
const [day, sunset] = await Promise.all([loadSkyPicture(WEATHER.day.sky.url, SRGBColorSpace), loadSkyPicture(WEATHER.sunset.sky.url, SRGBColorSpace)]);
atmosphere.addTime("day", day);
atmosphere.addTime("sunset", sunset);

const ground = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0x8b877d, roughness: 0.95 }));
ground.receiveShadow = true;
scene.add(ground);

type Label = Readonly<{ tag: HTMLElement; spot: Vector3 }>;
type Built = Readonly<{ group: Group; labels: readonly Label[]; middle: Vector3 }>;

function labelAt(text: string, spot: Vector3, isRow: boolean): Label {
  const tag = document.createElement("span");
  tag.className = isRow ? "name rows" : "name";
  tag.textContent = text;
  document.body.append(tag);
  return { tag, spot };
}

function shaded(mesh: Mesh): Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildWall({ rows, samples }: Wall): Built {
  const group = new Group();
  group.rotation.y = FACING;
  const half = ((samples.length - 1) * PANEL.pitch) / 2;
  const heightOf = (row: number): number => PANEL.foot + (rows.length - 1 - row + 0.5) * PANEL.rise;
  const back = shaded(new Mesh(new BoxGeometry(samples.length * PANEL.pitch, rows.length * PANEL.rise, 0.2), new MeshStandardMaterial({ color: 0x5d574e, roughness: 0.95 })));
  back.position.set(0, PANEL.foot + (rows.length * PANEL.rise) / 2, -1);
  group.add(back);
  samples.forEach(({ rows: materials }, column) => materials.forEach((material, row) => {
    const panel = shaded(new Mesh(new BoxGeometry(PANEL.wide, PANEL.high, PANEL.thick), material));
    panel.position.set(column * PANEL.pitch - half, heightOf(row), 0);
    const post = shaded(new Mesh(new CylinderGeometry(POST.radius, POST.radius, PANEL.high, 48), material));
    post.position.set(column * PANEL.pitch - half + POST.aside, heightOf(row), POST.out);
    group.add(panel, post);
  }));
  group.updateMatrixWorld(true);
  const at = (x: number, y: number): Vector3 => group.localToWorld(new Vector3(x, y, 0.2));
  const labels = [
    ...samples.map(({ name }, column) => labelAt(name, at(column * PANEL.pitch - half, 0.3), false)),
    ...rows.map((name, row) => labelAt(name, at(-half - PANEL.pitch * 0.62, heightOf(row)), true)),
  ];
  scene.add(group);
  return { group, labels, middle: at(0, EYE.height) };
}

const built = { metal: buildWall(WALLS.metal), glass: buildWall(WALLS.glass) };
let shown: keyof typeof built = new URLSearchParams(window.location.search).get("part") === "glass" ? "glass" : "metal";
let time: TimeOfDay = new URLSearchParams(window.location.search).get("time") === "sunset" ? "sunset" : "day";
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 2;
controls.maxDistance = 60;
controls.target.copy(built.metal.middle);
camera.position.copy(built.metal.group.localToWorld(new Vector3(0, EYE.height, EYE.away)));

function show(): void {
  for (const [name, { group, labels }] of Object.entries(built)) {
    group.visible = name === shown;
    for (const { tag } of labels) tag.hidden = name !== shown;
  }
  element("part").textContent = shown === "metal" ? "Show glass (G)" : "Show metal (G)";
  atmosphere.setTime(time);
}
const switchPart = (): void => { shown = shown === "metal" ? "glass" : "metal"; show(); };
const switchTime = (): void => { time = time === "day" ? "sunset" : "day"; show(); };
element("part").addEventListener("click", switchPart);
element("time").addEventListener("click", switchTime);
window.addEventListener("keydown", ({ code }) => { if (code === "KeyG") switchPart(); if (code === "KeyT") switchTime(); });
show();

renderer.setAnimationLoop(() => {
  controls.update();
  atmosphere.update(controls.target);
  for (const { tag, spot } of built[shown].labels) {
    const { x, y } = spot.clone().project(camera);
    tag.style.left = `${((x + 1) / 2) * window.innerWidth}px`;
    tag.style.top = `${((1 - y) / 2) * window.innerHeight}px`;
  }
  pipeline.render();
});
