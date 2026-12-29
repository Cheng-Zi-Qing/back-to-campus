import { describe, expect, it } from "vitest";
import { boxMarks } from "./contactSheet.mjs";

describe("measured boxes on a contact sheet", () => {
  it("draws each box where it was measured, with its name", () => {
    const [mark] = boxMarks([{ name: "glass", box: [0.25, 0.5, 0.35, 0.6] }]);
    expect(mark).toContain("left:25%;top:50%;width:10%;height:10%");
    expect(mark).toContain(">glass<");
  });

  it("draws nothing on a picture without boxes", () => {
    expect(boxMarks()).toEqual([]);
  });

  it("keeps markup in a name as text", () => {
    expect(boxMarks([{ name: "<b>", box: [0, 0, 1, 1] }])[0]).toContain("&lt;b&gt;");
  });
});
