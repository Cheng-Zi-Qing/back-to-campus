import { BoxGeometry, Matrix4, Quaternion, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { addBox, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addFoldedPavilion, addPlate, pavilionRing } from "../../../src/architecture/foldedPavilion";
import type { FoldedPavilion } from "../../../src/architecture/foldedPavilion";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { quadsGeometry } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const STANLEY_HALL_ID = 116418643;

const LOBBY: FoldedPavilion = {
  center: { x: 25.2, z: -521.3 }, corners: 8, hub: { radius: 3, top: 9.77 }, ridge: { inner: 9.3, outer: 10.95 }, valley: 8.9, reach: { ridge: 11.5, valley: 10.7, column: 9.9 }, sill: 5.5, foot: -3, baseWindows: [0],
};
const LINK: Plot = { x: [31.3, 38.5], z: [-540.8, -530] };
const VESTIBULE: Plot = { x: [35.3, 38.5], z: [-530, -518] };
const LINK_TOP = 8.3;
const STAIR = { x: 37, width: 2.6, foot: { z: -508.9, y: 2.5 }, landing: { z: -513.9, y: 4.8 }, risers: 14 } as const;
const CANOPY = { half: 2.2, foldRise: 0.38, thick: 0.22, front: { z: -508.3, y: 5.35 }, back: { z: -513.6, y: 6.75 }, flat: { z: -518, y: 7.4 } } as const;
const POST = 0.12;
const RAIL = { high: 0.95, thick: 0.05, spacing: 0.17 } as const;

export const stanleyWalls: readonly Ring[] = [pavilionRing(LOBBY), ringOf(LINK), ringOf(VESTIBULE)];
export const stanleyDecks: readonly Deck[] = [{
  points: [{ x: STAIR.x, ...STAIR.foot }, { x: STAIR.x, ...STAIR.landing }, { x: STAIR.x, y: STAIR.landing.y, z: VESTIBULE.z[1] + 0.3 }], width: STAIR.width, kind: "path",
}];

export function buildStanleyLobby(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addFoldedPavilion(kit, LOBBY);
  for (const plot of [LINK, VESTIBULE]) addLink(kit, plot);
  addGlassDoors(kit, frameOf(VESTIBULE, "south"), { x: STAIR.x - VESTIBULE.x[0], floor: STAIR.landing.y });
  addStairs(kit);
  addCanopy(kit);
  return kit.build();
}

function addLink(kit: Kit, { x: [west, east], z: [north, south] }: Plot): void {
  const [middleX, middleZ] = [(west + east) / 2, (north + south) / 2];
  const block = (material: FacadeMaterial, bottom: number, top: number, past: number): void =>
    kit.add(material, new BoxGeometry(east - west + past, top - bottom, south - north + past), new Matrix4().makeTranslation(middleX, (bottom + top) / 2, middleZ));
  block("redBrick", LOBBY.foot, LINK_TOP - 0.35, 0);
  block("lightMetal", LINK_TOP - 0.35, LINK_TOP, 0.3);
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
    addRailing(kit, edge);
  }
}

function addRailing(kit: Kit, x: number): void {
  const { foot, landing } = STAIR;
  const low = new Vector3(x, foot.y + 0.12, foot.z);
  const high = new Vector3(x, landing.y + 0.12, landing.z);
  const end = new Vector3(x, landing.y + 0.12, VESTIBULE.z[1]);
  for (const [from, to] of [[low, high], [high, end]] as const) {
    for (const lift of [0.12, RAIL.high]) addBeam(kit, { from: from.clone().setY(from.y + lift), to: to.clone().setY(to.y + lift), thick: RAIL.thick });
    const count = Math.round(from.distanceTo(to) / RAIL.spacing);
    for (let index = 0; index <= count; index++) {
      const { y, z } = from.clone().lerp(to, index / count);
      kit.add("fin", new BoxGeometry(0.025, RAIL.high, 0.025), new Matrix4().makeTranslation(x, y + RAIL.high / 2, z));
    }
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
