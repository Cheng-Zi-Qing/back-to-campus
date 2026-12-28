import { Mesh, MeshStandardMaterial, Scene } from "three";
import { describe, expect, it } from "vitest";
import { WINDOW_GLASS } from "../architecture/windowLights";
import { createPaneMarks } from "./paneMarks";

const paneOf = (name: string): MeshStandardMaterial => new MeshStandardMaterial({ name, emissive: 0x112233, emissiveIntensity: 0.5 });

describe("marking the panes", () => {
  it("lets window glass alone glow, without glare", () => {
    const [glass, wall] = [paneOf(WINDOW_GLASS), paneOf("brick")];
    const bloom = { enabled: true };
    createPaneMarks(new Scene().add(new Mesh(undefined, glass), new Mesh(undefined, wall)), bloom)("marked");
    expect([glass.emissive.getHex(), wall.emissive.getHex(), bloom.enabled]).toEqual([0xff00ff, 0x112233, false]);
  });

  it("puts everything back", () => {
    const glass = paneOf(WINDOW_GLASS);
    const bloom = { enabled: true };
    const mark = createPaneMarks(new Scene().add(new Mesh(undefined, glass)), bloom);
    mark("dark");
    mark("marked");
    mark("as it is");
    expect([glass.emissive.getHex(), glass.emissiveIntensity, bloom.enabled]).toEqual([0x112233, 0.5, true]);
  });
});
