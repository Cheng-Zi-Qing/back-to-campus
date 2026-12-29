import { describe, expect, it } from "vitest";
import man from "./bodies/man.json";
import { evenedNormals } from "./clothNormals";
import { pointsOf } from "./human";

const CRINKLED_DEGREES = 20;
const pieces = ["shorts", "shirt"] as const;

const turnsBetweenNeighbours = (name: (typeof pieces)[number]): readonly number[] => {
  const { normals } = pointsOf(man, man.pieces[name]);
  const faces = Object.values(man.pieces[name].faces).flat();
  return faces.map((corner, index) => {
    const [one, other] = [normals[corner], normals[faces[index % 3 === 2 ? index - 2 : index + 1] ?? 0]];
    return one === undefined || other === undefined ? 0 : (one.angleTo(other) * 180) / Math.PI;
  });
};

describe("the light on cloth", () => {
  it.each(pieces)("shows folds, not a crinkle from thread to thread, on the %s", (name) => {
    const turns = turnsBetweenNeighbours(name).toSorted((a, b) => a - b);
    expect(turns[Math.floor(turns.length * 0.95)]).toBeLessThan(CRINKLED_DEGREES);
  });

  it("leaves a flat sheet flat", () => {
    const flat = Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]);
    expect(evenedNormals(flat, [0, 1, 2])).toEqual(flat);
  });
});
