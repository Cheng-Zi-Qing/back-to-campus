import { describe, expect, it } from "vitest";
import { nextReadyMap, withReadyMap } from "./mapRelease.mjs";

const live = { repository: "someone/campus-ui", tag: "ui-map-6", file: "ui-map-6.tar.gz", sha256: "aaa" };

describe("sharing a finished map", () => {
  it("gives it the next number, so that older versions keep the map they were made with", () => {
    expect(nextReadyMap(live, { schoolId: "ui", sha256: "bbb" })).toEqual({ ...live, tag: "ui-map-7", file: "ui-map-7.tar.gz", sha256: "bbb" });
    expect(nextReadyMap({ ...live, tag: "ui-map-19" }, { schoolId: "ui", sha256: "bbb" }).tag).toBe("ui-map-20");
  });

  it("keeps the number when this very map is shared already", () => {
    expect(nextReadyMap(live, { schoolId: "ui", sha256: "aaa" })).toEqual(live);
  });

  it("changes nothing else in the file of the school", () => {
    const text = `{\n  "id": "ui",\n  "readyMap": ${JSON.stringify(live)},\n  "rings": [[1, 2], [3, 4]]\n}\n`;
    const next = nextReadyMap(live, { schoolId: "ui", sha256: "bbb" });
    expect(withReadyMap(text, live, next)).toBe(text.replaceAll("ui-map-6", "ui-map-7").replace("aaa", "bbb"));
  });

  it("stops when the file of the school does not name the map it should replace", () => {
    expect(() => withReadyMap("{}", live, { ...live, tag: "ui-map-7" })).toThrow("ui-map-6");
  });
});
