import { Matrix4, Mesh } from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import { requirePresent } from "../invariant";
import { drawnLengthOf, JoinedMesh } from "./joinedMesh";
import { belongsTo, partOf } from "./parts";
import type { Part } from "./parts";

type Site = Readonly<{ site: Object3D; prepare: (batch: JoinedMesh) => Promise<unknown> }>;
type Piece = Readonly<{ mesh: Mesh<BufferGeometry, Material>; above: readonly Object3D[]; layers: number }>;
type Kind = Readonly<{ part: Part; pieces: readonly Piece[] }>;
type Batch = Readonly<{ drawn: JoinedMesh; pieces: readonly Piece[] }>;
export type Gathering = Readonly<{ follow: () => void; showApart: () => void; release: () => void }>;

const NOWHERE = 0;
const UNMOVED = new Matrix4();

export function gatherAlike(tops: readonly Object3D[], { site, prepare }: Site): Gathering {
  const waiting = kindsIn(tops);
  const batches: Batch[] = [];
  let isApart = false;
  let isReleased = false;
  let isPreparing = false;
  const showApart = (): void => {
    isApart = true;
    for (const batch of batches) drawApart(batch);
  };
  const gatherNext = (): void => {
    const kind = waiting.pop();
    if (kind === undefined) return;
    isPreparing = true;
    const drawn = joined(kind);
    void prepare(drawn).then(() => {
      isPreparing = false;
      if (isReleased) return;
      const batch = { drawn, pieces: kind.pieces };
      batches.push(batch);
      site.add(drawn);
      if (isApart) drawApart(batch);
      else drawTogether(batch);
    });
  };
  return {
    showApart,
    follow: () => {
      if (isReleased) return;
      if (isApart) {
        isApart = false;
        for (const batch of batches) drawTogether(batch);
      }
      for (const batch of batches) followPieces(batch);
      if (!isPreparing) gatherNext();
    },
    release: () => {
      showApart();
      isReleased = true;
      for (const { drawn } of batches) drawn.removeFromParent().dispose();
    },
  };
}

function kindsIn(tops: readonly Object3D[]): Kind[] {
  const kinds = new Map<string, { part: Part; pieces: Piece[] }>();
  for (const top of tops) {
    const part = partOf(top);
    if (part === undefined) continue;
    top.updateWorldMatrix(true, true);
    top.traverse((mesh) => {
      if (!canBeGathered(mesh)) return;
      const kind = kinds.get(kindOf(mesh, part)) ?? { part, pieces: [] };
      kind.pieces.push({ mesh, above: upTo(mesh, top), layers: mesh.layers.mask });
      kinds.set(kindOf(mesh, part), kind);
    });
  }
  return [...kinds.values()].filter(({ pieces }) => pieces.length > 1);
}

function canBeGathered(thing: Object3D): thing is Mesh<BufferGeometry, Material> {
  if (!(thing instanceof Mesh) || thing.constructor !== Mesh || Array.isArray(thing.material)) return false;
  const isPlain = thing.frustumCulled && thing.renderOrder === 0 && Object.keys(thing.geometry.morphAttributes).length === 0;
  return isPlain && !(thing.material as Material).transparent && thing.matrixWorld.equals(UNMOVED);
}

function kindOf({ material, geometry, castShadow, receiveShadow }: Mesh<BufferGeometry, Material>, part: Part): string {
  const attributes = Object.entries(geometry.attributes).map(([name, { itemSize, normalized, array }]) => `${name} ${itemSize} ${normalized} ${array.constructor.name}`);
  return [part, material.uuid, geometry.index === null, castShadow, receiveShadow, ...attributes.toSorted()].join("|");
}

function upTo(thing: Object3D, top: Object3D): readonly Object3D[] {
  if (thing === top || thing.parent === null) return [thing];
  return [thing, ...upTo(thing.parent, top)];
}

function joined({ part, pieces }: Kind): JoinedMesh {
  const { material, castShadow, receiveShadow } = requirePresent(pieces[0], "a piece to gather").mesh;
  return Object.assign(belongsTo(part, new JoinedMesh(pieces.map(({ mesh }) => mesh.geometry), material)), { castShadow, receiveShadow });
}

function drawApart({ drawn, pieces }: Batch): void {
  drawn.visible = false;
  for (const { mesh, layers } of pieces) mesh.layers.mask = layers;
}

function drawTogether({ drawn, pieces }: Batch): void {
  drawn.visible = true;
  for (const { mesh } of pieces) mesh.layers.mask = NOWHERE;
}

function followPieces({ drawn, pieces }: Batch): void {
  pieces.forEach(({ mesh, above }, piece) => drawn.plan(piece, above.every(({ visible }) => visible), drawnLengthOf(mesh)));
}
