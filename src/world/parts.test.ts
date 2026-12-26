import { Object3D } from "three";
import { expect, it } from "vitest";
import { belongsTo, partOf, piecesOf } from "./parts";

it("remembers which part of the campus everything built belongs to, also what is built later", () => {
  const [piece] = piecesOf("streets", [{ x: 0, z: 0, reach: 1, build: () => [new Object3D()] }]);
  expect(piece?.build().map(partOf)).toEqual(["streets"]);
  expect(partOf(belongsTo("water", new Object3D()))).toBe("water");
  expect(partOf(new Object3D())).toBeUndefined();
});
