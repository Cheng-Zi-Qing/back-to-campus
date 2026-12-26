import { describe, expect, it } from "vitest";
import { bestOf, openingFaults, readOpening } from "./openingFaults.mjs";

const file = (name, start, end, bytes = 1e6) => ({ name, start, end, bytes });
const quick = { visibleAt: 5000, files: [file("assets/map.js", 100, 500), file("schools/ui/map.json", 600, 2000)], blocks: [{ start: 3000, duration: 200 }] };

describe("the opening of the page", () => {
  it("passes when everything needed is asked for at once and nothing freezes", () => {
    expect(openingFaults(readOpening(quick))).toEqual([]);
  });

  it("names the file that waited in the queue", () => {
    const faults = openingFaults(readOpening({ ...quick, files: [...quick.files, file("sky/noon.jpg", 2600, 3000)] }));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toContain("sky/noon.jpg");
  });

  it("is not misled by another script that arrives later", () => {
    const files = [...quick.files, file("sky/noon.jpg", 2900, 3000), file("assets/painter.js", 3100, 3200)];
    expect(openingFaults(readOpening({ ...quick, files }))[0]).toContain("sky/noon.jpg");
  });

  it("does not mind a file that lets more urgent ones go first while the line is busy", () => {
    const files = [...quick.files, file("schools/ui/terrain.gz", 600, 2600), file("sky/noon.jpg", 2650, 3000)];
    expect(openingFaults(readOpening({ ...quick, files }))).toEqual([]);
  });

  it("does not mind a late file that is not part of the view", () => {
    expect(openingFaults(readOpening({ ...quick, files: [...quick.files, file("api/visits", 4000, 4100, 100)] }))).toEqual([]);
  });

  it("counts only what arrives before the first view", () => {
    const later = file("schools/ui/sharp.webp", 5200, 9000, 50e6);
    expect(readOpening({ ...quick, files: [...quick.files, later] }).megabytes).toBe(2);
    expect(openingFaults(readOpening({ ...quick, files: [...quick.files, { ...later, end: 4000, start: 700 }] }))[0]).toContain("52.0 MB");
  });

  it("reports a late view and a freeze", () => {
    expect(openingFaults(readOpening({ ...quick, visibleAt: 9000, blocks: [{ start: 3000, duration: 1200 }] }))).toHaveLength(2);
  });

  it("does not count a freeze after the first view", () => {
    expect(readOpening({ ...quick, blocks: [{ start: 6000, duration: 1200 }] }).blockMs).toBe(0);
  });

  it("keeps the quicker of several openings and the shortest freeze", () => {
    expect(bestOf([{ visibleSeconds: 6, blockMs: 300 }, { visibleSeconds: 5, blockMs: 400 }])).toEqual({ visibleSeconds: 5, blockMs: 300 });
  });
});
