import { describe, expect, it } from "vitest";
import { sameFaults, UNSEEN } from "./sameFaults.mjs";

const alike = { name: "day", pixels: 0, most: 0 };

describe("pictures from before and after a change that must not be seen", () => {
  it("pass when nothing differs, or a few pixels by the least step a color has", () => {
    expect(sameFaults({ pictures: [alike, { name: "dusk", pixels: UNSEEN.pixels, most: UNSEEN.most }], states: [] })).toEqual([]);
  });

  it("fail when one pixel clearly differs, or many slightly", () => {
    expect(sameFaults({ pictures: [{ name: "dusk", pixels: 1, most: UNSEEN.most + 1 }], states: [] })[0]).toContain("dusk");
    expect(sameFaults({ pictures: [{ name: "dusk", pixels: UNSEEN.pixels + 1, most: 1 }], states: [] })).toHaveLength(1);
  });

  it("fail when a button does something else than before", () => {
    expect(sameFaults({ pictures: [alike], states: [{ step: "sound", before: "on", after: "off" }] })[0]).toContain("sound");
    expect(sameFaults({ pictures: [alike], states: [{ step: "sound", before: "on", after: "on" }] })).toEqual([]);
  });
});
