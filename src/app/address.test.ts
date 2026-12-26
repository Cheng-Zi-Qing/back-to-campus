import { describe, expect, it } from "vitest";
import { asksFor, poseFrom } from "./address";

describe("the address of the page", () => {
  it("holds where one stands and looks", () => {
    expect(poseFrom("#-106,4,4.71,0")).toEqual({ x: -106, z: 4, heading: 4.71, pitch: 0 });
  });

  it("holds no pose when a part is missing", () => {
    expect(poseFrom("")).toBeUndefined();
    expect(poseFrom("#1,2,3")).toBeUndefined();
  });

  it("asks for a tool by its name alone", () => {
    expect(asksFor("?school=ui&inspect", "inspect")).toBe(true);
    expect(asksFor("?school=ui", "inspect")).toBe(false);
  });
});
