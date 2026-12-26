import { BoxGeometry, Mesh, MeshStandardMaterial } from "three";
import type { Group, Material } from "three";
import { describe, expect, it } from "vitest";
import { createMaterialTrial, isTrialWanted } from "./materialTrial";

const steel = new MeshStandardMaterial({ color: 0x888888 });
const brick = new MeshStandardMaterial({ color: 0x883322 });
const newSteel = new MeshStandardMaterial({ color: 0xcccccc, metalness: 1 });
const ownSteel = new MeshStandardMaterial({ color: 0x224466 });
const parts = new Map([["steel", new BoxGeometry()], ["brick", new BoxGeometry()]] as const);

const shownIn = (group: Group): Material[] => {
  const seen: Material[] = [];
  group.traverseVisible((node) => {
    if (node instanceof Mesh) seen.push(node.material as Material);
  });
  return seen;
};
const setsOf = (sets: readonly (readonly Material[])[]): Set<Material>[] => sets.map((set) => new Set(set));

describe("a trial of new materials on a building", () => {
  it("starts with the new materials and goes back to the old ones on the same building", () => {
    const trial = createMaterialTrial(new Map([[steel, newSteel]]));
    const building = trial.createParts(parts, { steel, brick });
    const first = shownIn(building);
    trial.toggle();
    const second = shownIn(building);
    trial.toggle();
    expect(setsOf([first, second, shownIn(building)])).toEqual(setsOf([[newSteel, brick], [steel, brick], [newSteel, brick]]));
  });

  it("shows a building that is built after the switch in the materials of the moment", () => {
    const trial = createMaterialTrial(new Map([[steel, newSteel]]));
    trial.toggle();
    expect(new Set(shownIn(trial.createParts(parts, { steel, brick })))).toEqual(new Set([steel, brick]));
  });

  it("leaves alone a building that has a material of its own under the same name", () => {
    const trial = createMaterialTrial(new Map([[steel, newSteel]]));
    expect(shownIn(trial.createParts(parts, { steel: ownSteel, brick }))).toContain(ownSteel);
  });

  it("takes new materials for one building by name", () => {
    const trial = createMaterialTrial(new Map());
    expect(shownIn(trial.createParts(parts, { steel: ownSteel, brick }, { steel: newSteel }))).toContain(newSteel);
  });

  it("is on only when the address asks for it", () => {
    expect(["?school=ui&trial=materials", "?school=ui", ""].map(isTrialWanted)).toEqual([true, false, false]);
  });
});
