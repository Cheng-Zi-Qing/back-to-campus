import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../invariant";
import type { MapSummary } from "../mapPackage";
import { isInsideRing } from "../rings";
import { signRings, wrapWords } from "./createSigns";
import { placeSigns, titleOf } from "./placeSigns";

const map = JSON.parse(rawMap) as MapSummary;
const signs = placeSigns(map);

describe("building signs", () => {
  it("shows only the signs written down with evidence", () => {
    expect(signs).toHaveLength(map.signs.length);
    expect(signs.filter(({ title }) => title === "Jessup Hall")).toHaveLength(1);
    expect(signs.filter(({ title }) => title === "Stanley Residence Hall")).toHaveLength(1);
  });

  it("puts up no sign of its own on a named university building", () => {
    expect(placeSigns({ ...map, signs: [] })).toEqual([]);
  });

  it("never stands inside a building", () => {
    expect(signs.filter(({ x, z }) => map.buildings.some(({ ring }) => isInsideRing(ring, x, z)))).toEqual([]);
  });

  it("stands on grass or paving rather than where cars park, as long as there is room", () => {
    const parked = signs.filter(({ x, z }) => map.lots.some((ring) => isInsideRing(ring, x, z)));
    expect(parked.map(({ title }) => title)).toEqual([]);
  });

  it("gives small houses a low sign", () => {
    const signOf = (title: string) => requirePresent(signs.find((sign) => sign.title === title), title);
    expect(signOf("Obermann Center").scale).toBeLessThan(0.6);
    for (const title of ["Main Library", "Stanley Residence Hall"]) expect(signOf(title).scale).toBe(1);
  });

  it("takes up as much ground as it is drawn", () => {
    const wide = (scale: number): number => {
      const [[ax, az] = [0, 0], [bx, bz] = [0, 0]] = requirePresent(signRings([{ building: 1, x: 0, z: 0, facing: [0, 1], title: "Hall", address: null, scale }])[0], "ring");
      return Math.hypot(ax - bx, az - bz);
    };
    expect(wide(0.5)).toBeCloseTo(wide(1) / 2, 6);
  });

  it("leaves shops, churches and private houses without a university sign", () => {
    const titles = new Set(signs.map(({ title }) => title));
    for (const name of ["Johnson County Courthouse", "Zion Lutheran Church", "Phi Delta Theta"]) expect(titles.has(name)).toBe(false);
  });

  it("drops the bracketed abbreviation and wraps long names", () => {
    expect(titleOf("Medical Education Research Facility ( MERF )")).toBe("Medical Education Research Facility");
    expect(wrapWords("Van Allen Hall", (text) => text.length <= 9)).toEqual(["Van Allen", "Hall"]);
  });
});
