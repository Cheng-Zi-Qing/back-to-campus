import { Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from "three";
import { describe, expect, it } from "vitest";
import { createCornerShading } from "./cornerShading";

describe("the shading of corners", () => {
  it("does not draw the campus again for see-through things, also when the first one arrives later", () => {
    const scene = new Scene();
    const shading = createCornerShading(scene, new PerspectiveCamera());
    scene.add(new Mesh(undefined, new MeshBasicMaterial({ transparent: true })));
    shading.detectTransparency();
    expect(shading.configuration["transparencyAware"]).toBe(false);
  });
});
