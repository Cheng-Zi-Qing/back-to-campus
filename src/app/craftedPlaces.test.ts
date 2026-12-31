import { describe, expect, it } from "vitest";
import { gatherPlaces, isNearFile } from "./craftedPlaces";

const ring = (at: number) => [[at, 0], [at + 1, 0], [at + 1, 1]] as const;
const deck = (at: number) => ({ points: [{ x: at, y: 0, z: 0 }, { x: at + 2, y: 0, z: 0 }], width: 2, kind: "path" }) as const;

describe("the buildings of a school, one file for each", () => {
  it("are gathered in the order of their file names, whatever order the files arrive in", () => {
    const files = { "./crafted/b.ts": { decks: [deck(2)], walls: [ring(2)], ownRoof: [2] }, "./crafted/a.ts": { decks: [deck(1)], walls: [ring(1)], ownRoof: [1], ownWalls: [1] } };
    const { decks, walls, withOwnRoof, withOwnWalls } = gatherPlaces(files);
    expect(decks).toEqual([deck(1), deck(2)]);
    expect(walls).toEqual([ring(1), ring(2)]);
    expect([...withOwnRoof]).toEqual([1, 2]);
    expect([...withOwnWalls]).toEqual([1]);
  });

  it("may leave out everything they do not have", () => {
    expect(gatherPlaces({ "./crafted/yard.ts": {} })).toMatchObject({ decks: [], walls: [], rails: [], plants: [], lamps: [], ownedAreas: [] });
  });

  it("refuses two files that make the same building, since the later would stand in the earlier", () => {
    expect(() => gatherPlaces({ "./crafted/a.ts": { ownRoof: [7] }, "./crafted/b.ts": { ownRoof: [7] } })).toThrow("craftedPlaces.twice: 7 is made in ./crafted/a.ts and ./crafted/b.ts");
    expect(() => gatherPlaces({ "./crafted/a.ts": { ownWalls: [7] }, "./crafted/b.ts": { ownWalls: [7] } })).toThrow("craftedPlaces.twice");
  });

  it("refuses a file without its description, which would otherwise be missing from the campus unseen", () => {
    expect(() => gatherPlaces({ "./crafted/a.ts": undefined })).toThrow("craftedPlaces.empty: ./crafted/a.ts");
  });

  it("are known by their file name when they stand near the start of a visit", () => {
    expect(["./crafted/kinnick.near.ts", "./crafted/hancher.ts", "./crafted/nearby.ts"].filter(isNearFile)).toEqual(["./crafted/kinnick.near.ts"]);
  });
});
