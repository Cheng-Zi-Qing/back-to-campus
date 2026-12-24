import { describe, expect, it } from "vitest";
import { isInsideRing, longEdges, placeAlong } from "./rings";

const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;

describe("rings", () => {
  it("tells inside from outside", () => {
    expect(isInsideRing(square, 5, 5)).toBe(true);
    expect(isInsideRing(square, 12, 5)).toBe(false);
  });

  it("joins nearly straight corners into one wall", () => {
    expect(longEdges([[0, 0], [5, 0.01], [10, 0], [10, 10], [0, 10]])).toHaveLength(4);
  });

  it("places posts at even spacing beside a path", () => {
    const posts = placeAlong([[0, 0], [30, 0]], { spacing: 10, offset: 2 });
    expect(posts.map(({ x }) => x)).toEqual([5, 15, 25]);
    expect(posts.every(({ z }) => Math.abs(z) === 2)).toBe(true);
  });
});
