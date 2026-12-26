import { BoxGeometry } from "three";
import { describe, expect, it } from "vitest";
import { gridOf, onGround, patchesOf, pictureOf, scanTable, topHeights } from "./levelGrid.mjs";

const AREA = { west: 0, north: 0, east: 4, south: 2, step: 1 };

describe("heights of the model beside the laser scan", () => {
  it("reads the table that scan:slice prints", () => {
    const answer = "heights between the two levels, west to east, one row per z\nz \\ x       0.0    1.0\n    0.0     1.5      -\n    1.0    -2.0    3.0\nwest and east edge for each z\n     0.5   0.0 ..   1.0  9 points\n";
    expect(scanTable(answer)).toEqual([[1.5, undefined], [-2, 3]]);
  });

  it("takes the highest face over the middle of each cell", () => {
    const low = new BoxGeometry(4, 1, 2).translate(2, 0.5, 1);
    const high = new BoxGeometry(1, 3, 1).translate(1.5, 1.5, 0.5);
    expect(topHeights([low, high], AREA)).toEqual([[1, 3, 1, 1], [1, 1, 1, 1]]);
  });

  it("leaves a cell empty where nothing is built", () => {
    expect(topHeights([new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5)], AREA)[1]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("takes the ground where nothing is built, so that a missing wing is seen", () => {
    expect(onGround([[undefined, 3]], AREA, (x, z) => x + z)).toEqual([[1, 3]]);
  });

  it("joins neighboring cells that are wrong the same way", () => {
    const cells = gridOf([[5, 5, 1, 1], [5, undefined, 1, 4]], [[1, 1, 1, 1], [1, 1, 1, 1.5]], 1);
    expect(patchesOf(cells, AREA)).toEqual([{ kind: "too low", cells: 3, area: 3, scanned: 5, modelled: 1, isThin: true, x: [0, 2], z: [0, 2] }, { kind: "too low", cells: 1, area: 1, scanned: 4, modelled: 1.5, isThin: true, x: [3, 4], z: [1, 2] }]);
    const [block] = patchesOf(gridOf([[5, 5, 5], [5, 5, 5], [5, 5, 5]], [[1, 1, 1], [1, 1, 1], [1, 1, 1]], 1), AREA);
    expect(block.isThin).toBe(false);
    expect(pictureOf(cells)).toEqual(["--..", "- .-"]);
  });
});
