import { describe, expect, it } from "vitest";
import { besideStoneFaults, besideStoneOf } from "./brickBesideStone.mjs";

const STONE = { colors: Array.from({ length: 50 }, () => [0.8, 0.8, 0.8]) };
const COLD_STONE = { colors: STONE.colors.map(([red, green, blue]) => [red * 0.7, green, blue * 1.3]) };
const wallOf = ({ brick = [0.3, 0.18, 0.17], joint = [0.75, 0.72, 0.7] } = {}) => ({ colors: Array.from({ length: 200 }, (_, index) => (index % 5 === 0 ? joint : brick)) });
const photo = besideStoneOf(wallOf(), STONE);
const faultsWith = (wall, areJointsSeen = true) => besideStoneFaults([{ place: "hall", view: "court", areJointsSeen, photo, ours: besideStoneOf(wallOf(wall), STONE) }]);

describe("brick beside the stone of the same picture", () => {
  it("accepts a wall like the one in the photo", () => {
    expect(faultsWith({})).toEqual([]);
  });

  it("does not take the color of the light for the color of the brick", () => {
    const cold = { colors: wallOf().colors.map(([red, green, blue]) => [red * 0.7, green, blue * 1.3]) };
    expect(besideStoneOf(cold, COLD_STONE).red).toBeCloseTo(photo.red);
  });

  it("reports brick that is too orange or too gray", () => {
    expect(faultsWith({ brick: [0.4, 0.18, 0.12] })[0]).toContain("too orange");
    expect(faultsWith({ brick: [0.22, 0.18, 0.17] })[0]).toContain("too gray");
  });

  it("reports joints that hardly differ from the brick, or glare", () => {
    expect(faultsWith({ joint: [0.35, 0.3, 0.28] })[0]).toContain("joints too dark");
    expect(faultsWith({ brick: [0.15, 0.09, 0.085] })[0]).toContain("joints too light");
  });

  it("does not judge joints that cannot be seen in the photo", () => {
    expect(faultsWith({ joint: [0.35, 0.3, 0.28] }, false)).toEqual([]);
  });
});
