import { describe, expect, it } from "vitest";
import { namedPhotos } from "./localPhotos.mjs";

const address = "https://commons.example/hall";
const rows = [[0, "File:Capitol Street.jpg", address], [20, "File:North Hall - University 01.jpg", address, "CC BY-SA 4.0"]];

describe("photos already on this computer", () => {
  it("are found by the name of the building in their title", () => {
    expect(namedPhotos([{ folder: "data/raw/photos2", list: rows, files: ["00.jpg", "20.jpg"] }], "North Hall")).toEqual([{ file: "data/raw/photos2/20.jpg", title: "North Hall - University 01" }]);
  });

  it("are found in a list that is kept by title, whose files are numbered in order", () => {
    const list = { "File:Capitol Street.jpg": [address], "File:North Hall, west side.jpg": [address] };
    expect(namedPhotos([{ folder: "data/raw/photos3", list, files: ["0.jpg", "1.jpg"] }], "north hall")).toEqual([{ file: "data/raw/photos3/1.jpg", title: "North Hall, west side" }]);
  });

  it("are not named when the picture itself is gone", () => {
    expect(namedPhotos([{ folder: "data/raw/photos2", list: rows, files: ["00.jpg"] }], "North Hall")).toEqual([]);
  });
});
