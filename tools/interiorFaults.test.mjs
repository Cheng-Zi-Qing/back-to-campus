import { describe, expect, it } from "vitest";
import { headingTo, interiorFaults } from "./interiorFaults.mjs";

const bodyIn = ({ wallAt = Infinity, floorAt = () => 0 }) => {
  let here = { x: 0, y: 0, z: 0 };
  return {
    place: ({ x, z }) => (here = { x, y: floorAt(x, z), z }),
    step: ({ heading, seconds }) => {
      const x = Math.min(wallAt, here.x - Math.sin(heading) * 1.5 * seconds);
      const z = here.z - Math.cos(heading) * 1.5 * seconds;
      return (here = { x, y: floorAt(x, z), z });
    },
  };
};
const way = { name: "main door", evidence: "plan", path: [{ x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }] };

describe("walking into a building", () => {
  it("turns north for zero and west for a quarter turn", () => {
    expect(headingTo({ x: 0, z: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(headingTo({ x: 0, z: 0 }, { x: -5, z: 0 })).toBeCloseTo(Math.PI / 2);
  });

  it("finds nothing wrong with an open way", () => {
    expect(interiorFaults(bodyIn({}), [{ building: "Library", ways: [way] }])).toEqual([]);
  });

  it("reports the spot where a wall stops one on the way in", () => {
    const [fault] = interiorFaults(bodyIn({ wallAt: 3 }), [{ building: "Library", ways: [way] }]);
    expect(fault).toContain("gets no further than 3.0,0.0,0.0");
  });

  it("reports a floor that is not where the plan has it", () => {
    const [fault] = interiorFaults(bodyIn({ floorAt: (x) => (x > 4 ? -1 : 0) }), [{ building: "Library", ways: [way] }]);
    expect(fault).toContain("the floor there is 0");
  });

  it("reports a closed wall that one walks through, and only that one", () => {
    const closed = [{ name: "west wall", evidence: "plan", from: { x: 0, y: 0, z: 0 }, to: { x: 4, y: 0, z: 0 } }];
    expect(interiorFaults(bodyIn({}), [{ building: "Library", ways: [way], closed }])).toEqual(["Library, west wall: one walks right through the wall"]);
    expect(interiorFaults(bodyIn({ wallAt: 7 }), [{ building: "Library", ways: [way], closed: [{ ...closed[0], to: { x: 9, y: 0, z: 0 } }] }])).toEqual([]);
  });

  it("asks for evidence and for at least one way in", () => {
    expect(interiorFaults(bodyIn({}), [{ building: "Library", ways: [{ ...way, evidence: "" }] }])).toEqual(["Library, main door: no evidence given"]);
    expect(interiorFaults(bodyIn({}), [{ building: "Library" }])).toEqual(["Library has no way in to walk"]);
  });
});
