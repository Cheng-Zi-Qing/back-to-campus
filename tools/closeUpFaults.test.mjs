import { describe, expect, it } from "vitest";
import { closeUpFaults, fineDetail } from "./closeUpFaults.mjs";

const COLUMNS = 120;
const ROWS = 60;
const grid = (levelAt) => Array.from({ length: COLUMNS * ROWS }, (_, index) => levelAt(index % COLUMNS, Math.floor(index / COLUMNS)));
const speck = (column, row) => (Math.sin(column * 127.1 + row * 311.7) * 43758.5453) % 1;
const smooth = (edge) => edge * edge * (3 - 2 * edge);

function stretched(times) {
  return grid((column, row) => {
    const [across, down] = [column / times, row / times];
    const [left, top] = [Math.floor(across), Math.floor(down)];
    const [alongX, alongY] = [smooth(across - left), smooth(down - top)];
    const upper = speck(left, top) * (1 - alongX) + speck(left + 1, top) * alongX;
    const lower = speck(left, top + 1) * (1 - alongX) + speck(left + 1, top + 1) * alongX;
    return 90 + 30 * (upper * (1 - alongY) + lower * alongY);
  });
}

describe("fineDetail", () => {
  it("finds none in one flat color", () => {
    expect(fineDetail(grid(() => 90), COLUMNS)).toBe(0);
  });

  it("finds none in a slow change of light across the picture", () => {
    expect(fineDetail(grid((column, row) => 60 + column * 0.4 + row * 0.3), COLUMNS)).toBeLessThan(0.05);
  });

  it("finds plenty in grain the size of a pixel", () => {
    expect(fineDetail(stretched(1), COLUMNS)).toBeGreaterThan(5);
  });

  it("finds less the more a painted picture is stretched", () => {
    const [sharp, soft, softest] = [1, 4, 13].map((times) => fineDetail(stretched(times), COLUMNS));
    expect(sharp).toBeGreaterThan(soft);
    expect(soft).toBeGreaterThan(softest);
  });
});

describe("closeUpFaults", () => {
  it("passes ground with grain to see from standing height", () => {
    expect(closeUpFaults([{ name: "lawn", fine: 15.9 }, { name: "road", fine: 2.2 }])).toEqual([]);
  });

  it("reports ground that is a stretched picture, with what was measured", () => {
    const faults = closeUpFaults([{ name: "field turf", fine: 0.12 }, { name: "lawn", fine: 15.9 }]);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toContain("field turf");
    expect(faults[0]).toContain("0.12");
  });

  it("reports a painted picture stretched thirteen times, as the field turf was", () => {
    expect(closeUpFaults([{ name: "stretched", fine: fineDetail(stretched(13), COLUMNS) }])).toHaveLength(1);
  });
});
