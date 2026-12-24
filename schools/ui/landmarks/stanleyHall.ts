import { BoxGeometry, ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { addBox, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addFoldedPavilion, addPlate, pavilionRing } from "../../../src/architecture/foldedPavilion";
import type { FoldedPavilion } from "../../../src/architecture/foldedPavilion";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { facadeFrame, quadsGeometry } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const STANLEY_HALL_ID = 116418643;

const LOBBY: FoldedPavilion = {
  center: { x: 25.2, z: -521.3 }, corners: 8, hub: { radius: 3, top: 9.77 }, ridge: { inner: 9.3, outer: 10.95 }, valley: 8.9, reach: { ridge: 11.5, valley: 10.7, column: 9.9 }, sill: 5.5, foot: -3, baseWindows: [0, 6, 7],
};
const LINK: Plot = { x: [31.3, 38.5], z: [-540.8, -530] };
const VESTIBULE: Plot = { x: [35.3, 38.5], z: [-530, -518] };
const LINK_TOP = 8.3;
const STAIR = { x: 37, width: 2.6, foot: { z: -508.9, y: 2.5 }, landing: { z: -513.9, y: 4.8 }, risers: 14 } as const;
const COURTYARD_DOOR = { z: -539.1, floor: 4.6 } as const;
const STREET_DOOR = { plot: { x: [33.7, 35.45], z: [-518, -516.9] }, floor: 2.15, head: 4.35, leaf: { x: 0.58, width: 0.84, top: 2.1 }, sidelight: { x: 1.4, width: 0.46 }, transom: { bottom: 2.2 } } as const;
const LEDGE = { front: -514.6, outline: [[31.45, -514.6], [35.45, -514.6], [35.45, -518], [34.35, -518], [34.35, -517.5]], bottom: 4.35 } as const;
const GARDEN_WALL = { plot: { x: [38.7, 51.5], z: [-509.2, -508.85] }, foot: 1.5, top: 3.95, cap: 0.14, past: 0.06 } as const;
const PLANTERS = [
  { plot: { x: [19.5, 23.5], z: [-511.5, -509.9] }, foot: 0, top: 1.95 },
  { plot: { x: [32.4, 35.2], z: [-511.6, -509.7] }, foot: 1, top: 2.5 },
] as const;
const TREE_BOXES = [[20, 1.5], [33, 2.6], [46, 3.45], [65, 4.25], [84, 4.4], [98, 4.1]] as const;
const TREE_BOX = { z: -507.2, long: 2.6, deep: 1.5, kerb: 0.16, down: 1, soil: 0.06 } as const;
const STAIRWELL_WINDOWS = { x: 4.9, width: 1.25, height: 1.9, top: 26.7, floor: 3.1, count: 6, ledge: { width: 1.9, high: 0.2, front: 0.7 } } as const;
const ROOF_RAIL = { from: 0.2, to: 5.8, foot: 26.65, spacing: 1.4 } as const;
const CANOPY = { half: 2.2, foldRise: 0.38, thick: 0.22, front: { z: -508.3, y: 5.35 }, back: { z: -513.6, y: 6.75 }, flat: { z: -518, y: 7.4 } } as const;
const POST = 0.12;
const RAIL = { high: 0.95, thick: 0.05, spacing: 0.17 } as const;

export const stanleyWalls: readonly Ring[] = [pavilionRing(LOBBY), ringOf(LINK), ringOf(VESTIBULE), ringOf(STREET_DOOR.plot), ringOf(GARDEN_WALL.plot), ...PLANTERS.map(({ plot }) => ringOf(plot))];
export const stanleyPlants = [
  { x: 33, z: TREE_BOX.z, height: 4.2, crownRadius: 1.5, species: "broadleaf" as const },
  { x: 46, z: TREE_BOX.z, height: 6.2, crownRadius: 2.5, species: "broadleaf" as const },
  { x: 47, z: -513, height: 5.6, crownRadius: 2.5, species: "broadleaf" as const },
];
export const stanleyDecks: readonly Deck[] = [{
  points: [{ x: STAIR.x, ...STAIR.foot }, { x: STAIR.x, ...STAIR.landing }, { x: STAIR.x, y: STAIR.landing.y, z: VESTIBULE.z[1] + 0.3 }], width: STAIR.width, kind: "path",
}];

export function buildStanleyLobby(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addFoldedPavilion(kit, LOBBY);
  for (const plot of [LINK, VESTIBULE]) addLink(kit, plot);
  addGlassDoors(kit, frameOf(VESTIBULE, "south"), { x: STAIR.x - VESTIBULE.x[0], floor: STAIR.landing.y });
  addGlassDoors(kit, frameOf(LINK, "east"), { x: LINK.z[1] - COURTYARD_DOOR.z, floor: COURTYARD_DOOR.floor });
  addStreetDoor(kit);
  addStairs(kit);
  addCanopy(kit);
  addForecourt(kit);
  addStairwell(kit);
  return kit.build();
}

function addLink(kit: Kit, { x: [west, east], z: [north, south] }: Plot): void {
  const [middleX, middleZ] = [(west + east) / 2, (north + south) / 2];
  const block = (material: FacadeMaterial, bottom: number, top: number, past: number): void =>
    kit.add(material, new BoxGeometry(east - west + past, top - bottom, south - north + past), new Matrix4().makeTranslation(middleX, (bottom + top) / 2, middleZ));
  block("redBrick", LOBBY.foot, LINK_TOP - 0.35, 0);
  block("lightMetal", LINK_TOP - 0.35, LINK_TOP, 0.3);
}

function addStreetDoor(kit: Kit): void {
  const { plot, floor, head, leaf, sidelight, transom } = STREET_DOOR;
  const frame = frameOf(plot, "south");
  const { width } = frame;
  addBox(kit, frame, "paleMetal", { x: width / 2, bottom: LOBBY.foot, top: head, width, back: plot.z[0] - plot.z[1], front: 0 });
  const pane = (x: number, across: number, bottom: number, top: number): void => addBox(kit, frame, "curtainGlass", { x, bottom: floor + bottom, top: floor + top, width: across, back: 0, front: 0.03 });
  pane(leaf.x, leaf.width, 0.25, leaf.top);
  pane(sidelight.x, sidelight.width, 0.25, leaf.top);
  pane(width / 2, width - 0.16, transom.bottom, head - floor - 0.06);
  addBox(kit, frame, "steel", { x: leaf.x + leaf.width / 2 - 0.1, bottom: floor + 0.85, top: floor + 1.35, width: 0.04, back: 0.03, front: 0.1 });
  const [first, ...rest] = LEDGE.outline;
  const shape = rest.reduce((drawn, [x, z]) => drawn.lineTo(x, -z), new Shape().moveTo(first[0], -first[1]));
  const slab = new ExtrudeGeometry(shape, { depth: STAIR.landing.y - LEDGE.bottom, bevelEnabled: false }).rotateX(-Math.PI / 2);
  kit.add("concrete", slab, new Matrix4().makeTranslation(0, LEDGE.bottom, 0));
  addRailing(kit, new Vector3(31.75, STAIR.landing.y, LEDGE.front - 0.1), new Vector3(35.45, STAIR.landing.y, LEDGE.front - 0.1));
}

function addForecourt(kit: Kit): void {
  const { plot, foot, top, cap, past } = GARDEN_WALL;
  const wall = frameOf(plot, "south");
  const depth = plot.z[1] - plot.z[0];
  addBox(kit, wall, "redBrick", { x: wall.width / 2, bottom: foot, top: top - cap, width: wall.width, back: -depth, front: 0 });
  addBox(kit, wall, "concrete", { x: wall.width / 2, bottom: top - cap, top, width: wall.width + 2 * past, back: -depth - past, front: past });
  for (const planter of PLANTERS) addParapetBlock(kit, { ...planter, drop: 0.12, wall: "formedConcrete", coping: "formedConcrete" });
  for (const [x, rim] of TREE_BOXES) addTreeBox(kit, x, rim);
}

function addTreeBox(kit: Kit, x: number, rim: number): void {
  const { z, long, deep, kerb, down, soil } = TREE_BOX;
  const block = (material: FacadeMaterial, spot: Readonly<{ x: number; z: number; long: number; deep: number; top: number }>): void =>
    kit.add(material, new BoxGeometry(spot.long, down, spot.deep), new Matrix4().makeTranslation(spot.x, spot.top - down / 2, spot.z));
  for (const side of [-1, 1]) {
    block("concrete", { x, z: z + (side * (deep - kerb)) / 2, long, deep: kerb, top: rim });
    block("concrete", { x: x + (side * (long - kerb)) / 2, z, long: kerb, deep: deep - 2 * kerb, top: rim });
  }
  block("darkTimber", { x, z, long: long - 2 * kerb, deep: deep - 2 * kerb, top: rim - soil });
}

function addStairwell(kit: Kit): void {
  const frame = facadeFrame({ x: 27, z: -531 }, { x: 19.3, z: -532.67 });
  const { x, width, height, top, floor, count, ledge } = STAIRWELL_WINDOWS;
  for (let story = 0; story < count; story++) {
    const head = top - story * floor;
    addBox(kit, frame, "concrete", { x, bottom: head, top: head + ledge.high, width: ledge.width, back: -0.2, front: ledge.front });
    addBox(kit, frame, "steel", { x, bottom: head - height, top: head, width, back: -0.2, front: 0.05 });
    addBox(kit, frame, "curtainGlass", { x, bottom: head - height + 0.08, top: head - 0.08, width: width - 0.16, back: 0.05, front: 0.07 });
  }
  const { from, to, foot, spacing } = ROOF_RAIL;
  for (const lift of [0.55, 1.1]) addBox(kit, frame, "fin", { x: (from + to) / 2, bottom: foot + lift - 0.04, top: foot + lift, width: to - from, back: -0.24, front: -0.2 });
  for (let along = from; along <= to; along += spacing) addBox(kit, frame, "fin", { x: along, bottom: foot, top: foot + 1.1, width: 0.05, back: -0.25, front: -0.2 });
}

function addStairs(kit: Kit): void {
  const { x, width, foot, landing, risers } = STAIR;
  const depth = (foot.z - landing.z) / risers;
  const back = VESTIBULE.z[1];
  for (let step = 0; step < risers; step++) {
    const top = foot.y + ((step + 1) * (landing.y - foot.y)) / risers;
    const front = foot.z - step * depth;
    kit.add("concrete", new BoxGeometry(width, 0.4, depth + 0.03), new Matrix4().makeTranslation(x, top - 0.2, front - depth / 2));
  }
  kit.add("concrete", new BoxGeometry(width + 0.5, landing.y - LOBBY.foot, landing.z - back), new Matrix4().makeTranslation(x, (landing.y + LOBBY.foot) / 2, (landing.z + back) / 2));
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 + 0.12);
    const cheek = { x: [edge - 0.12, edge + 0.12], z: [landing.z, foot.z] } as const;
    const face = frameOf(cheek, "west");
    addPlate(kit, { ...face, matrix: face.matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, -0.24)) }, { material: "concrete", depth: 0.24, outline: [[0, LOBBY.foot], [face.width, LOBBY.foot], [face.width, foot.y + 0.12], [0, landing.y + 0.12]] });
    const foothold = (y: number, z: number): Vector3 => new Vector3(edge, y + 0.12, z);
    addRailing(kit, foothold(foot.y, foot.z), foothold(landing.y, landing.z));
    addRailing(kit, foothold(landing.y, landing.z), foothold(landing.y, back));
  }
}

function addRailing(kit: Kit, from: Vector3, to: Vector3): void {
  for (const lift of [0.12, RAIL.high]) addBeam(kit, { from: from.clone().setY(from.y + lift), to: to.clone().setY(to.y + lift), thick: RAIL.thick });
  const count = Math.round(from.distanceTo(to) / RAIL.spacing);
  for (let index = 0; index <= count; index++) {
    const { x, y, z } = from.clone().lerp(to, index / count);
    kit.add("fin", new BoxGeometry(0.025, RAIL.high, 0.025), new Matrix4().makeTranslation(x, y + RAIL.high / 2, z));
  }
}

type Beam = Readonly<{ from: Vector3; to: Vector3; thick: number }>;

function addBeam(kit: Kit, { from, to, thick }: Beam): void {
  const along = to.clone().sub(from);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), along.clone().normalize());
  kit.add("fin", new BoxGeometry(thick, thick, along.length()), new Matrix4().compose(from.clone().lerp(to, 0.5), turn, new Vector3(1, 1, 1)));
}

function addCanopy(kit: Kit): void {
  const { half, foldRise, thick, front, back, flat } = CANOPY;
  const { x } = STAIR;
  type Corner = readonly [number, number, number];
  const slab = (lift: number) => [-1, 1].map((side) => [
    [x, front.y + foldRise - lift, front.z], [x + side * half, front.y - lift, front.z], [x + side * half, back.y - lift, back.z], [x, back.y + foldRise - lift, back.z],
  ] as const satisfies readonly Corner[]);
  const [upper, lower] = [slab(0), slab(thick)];
  kit.add("lightMetal", quadsGeometry(upper));
  kit.add("concrete", quadsGeometry(lower));
  kit.add("lightMetal", quadsGeometry(upper.flatMap(([a, b, c, d], index) => {
    const [e, f, g, h] = lower[index] ?? [a, b, c, d];
    return [[a, b, f, e], [b, c, g, f], [c, d, h, g]] as const;
  })));
  addBox(kit, frameOf({ x: [x - half, x + half], z: [flat.z, back.z] }, "south"), "lightMetal", { x: half, bottom: flat.y - 0.28, top: flat.y, width: 2 * half, back: flat.z - back.z, front: 0.35 });
  for (const side of [-1, 1]) {
    for (const [z, top] of [[front.z - 0.7, front.y + 0.05], [back.z + 0.2, back.y - 0.1], [back.z - 0.3, flat.y - 0.2]] as const) {
      kit.add("fin", new BoxGeometry(POST, top - STAIR.foot.y + 1, POST), new Matrix4().makeTranslation(x + side * (STAIR.width / 2 + 0.35), (top + STAIR.foot.y - 1) / 2, z));
    }
  }
}
