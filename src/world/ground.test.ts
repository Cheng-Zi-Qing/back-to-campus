import { describe, expect, it } from "vitest";
import { madeOnce } from "./ground";

describe("what the ground is drawn with", () => {
  it("is made once, however often the material is compiled, so that the lawn never changes under the viewer", () => {
    let count = 0;
    const make = madeOnce(() => ({ lawn: (count += 1) }));
    expect(make()).toBe(make());
    expect(count).toBe(1);
  });
});
