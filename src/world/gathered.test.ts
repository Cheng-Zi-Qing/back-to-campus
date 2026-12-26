import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera } from "three";
import type { Object3D } from "three";
import { describe, expect, it } from "vitest";
import { gatherAlike } from "./gathered";
import { JoinedMesh } from "./joinedMesh";
import { belongsTo } from "./parts";

const stone = new MeshStandardMaterial();
const glass = new MeshStandardMaterial({ transparent: true });
const box = (material = stone): Mesh => new Mesh(new BoxGeometry(), material);

async function gathered(...things: readonly Object3D[]) {
  const site = new Group();
  const pile = belongsTo("roofs", new Group().add(...things));
  site.add(pile);
  const gathering = gatherAlike([pile], { site, prepare: () => Promise.resolve() });
  for (let picture = 0; picture < 20; picture++) {
    gathering.follow();
    await Promise.resolve();
  }
  const batches = site.children.filter((child) => child instanceof JoinedMesh);
  return { site, gathering, batches, first: batches[0] };
}

const WHOLE = 36;
function watching(back = 10): PerspectiveCamera {
  const camera = new PerspectiveCamera();
  camera.position.z = back;
  camera.updateMatrixWorld();
  return camera;
}

const isDrawnItself = (mesh: Mesh): boolean => mesh.layers.mask !== 0;

describe("gathering what is alike into one object", () => {
  it("draws all meshes of one material as one, of the same part of the campus", async () => {
    const boxes = [box(), box(), box()];
    const { batches, first } = await gathered(...boxes);
    expect(batches).toHaveLength(1);
    expect(first?.instanceCount).toBe(3);
    expect(first?.userData["part"]).toBe("roofs");
    expect(boxes.some(isDrawnItself)).toBe(false);
  });

  it("leaves alone what is see-through, moved, or the only one of its kind", async () => {
    const moved = box();
    moved.position.x = 3;
    const alone = box(new MeshStandardMaterial());
    const others = [box(glass), box(glass), moved, alone];
    const { batches } = await gathered(...others);
    expect(batches).toHaveLength(0);
    expect(others.every(isDrawnItself)).toBe(true);
  });

  it("hides and shows a piece with the mesh it came from, or anything above it", async () => {
    const [one, two] = [box(), box()];
    const tile = new Group().add(two);
    const { gathering, first } = await gathered(one, tile);
    one.visible = false;
    tile.visible = false;
    gathering.follow();
    expect(first?.inSightOf(watching())).toEqual([]);
    tile.visible = true;
    gathering.follow();
    expect(first?.inSightOf(watching())).toEqual([{ start: WHOLE, count: WHOLE }]);
  });

  it("draws as much of a piece as was planned for its mesh", async () => {
    const [one, two] = [box(), box()];
    const { gathering, first } = await gathered(one, two);
    one.geometry.setDrawRange(0, 12);
    gathering.follow();
    expect(first?.inSightOf(watching())).toEqual([{ start: 0, count: 12 }, { start: WHOLE, count: WHOLE }]);
  });

  it("draws neighbours in one go, and nothing behind the viewer", async () => {
    const { first } = await gathered(box(), box(), box());
    expect(first?.inSightOf(watching())).toEqual([{ start: 0, count: 3 * WHOLE }]);
    expect(first?.inSightOf(watching(-10))).toEqual([]);
  });

  it("keeps the corners only once in memory", async () => {
    const one = box();
    const before = [...one.geometry.getAttribute("position").array];
    const { first } = await gathered(one, box());
    const { array } = one.geometry.getAttribute("position");
    expect([...array]).toEqual(before);
    expect(array.buffer).toBe(first?.geometry.getAttribute("position").array.buffer);
  });

  it("gives the separate meshes back for a measurement and gathers them again for the next picture", async () => {
    const boxes = [box(), box()];
    const { gathering, first } = await gathered(...boxes);
    gathering.showApart();
    expect([boxes.every(isDrawnItself), first?.visible]).toEqual([true, false]);
    gathering.follow();
    expect([boxes.some(isDrawnItself), first?.visible]).toEqual([false, true]);
  });

  it("lets go of everything for good", async () => {
    const boxes = [box(), box()];
    const { site, gathering } = await gathered(...boxes);
    gathering.release();
    gathering.follow();
    expect(boxes.every(isDrawnItself)).toBe(true);
    expect(site.children.some((child) => child instanceof JoinedMesh)).toBe(false);
  });
});
