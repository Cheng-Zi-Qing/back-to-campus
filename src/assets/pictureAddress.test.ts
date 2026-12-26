import { describe, expect, it } from "vitest";
import { pictureAddress } from "./pictureAddress";

describe("the address of a shared picture", () => {
  it("is the photo itself while working and the smaller file on the built site", () => {
    expect(pictureAddress("/sky/noon.jpg", false)).toBe("/sky/noon.jpg");
    expect(pictureAddress("/sky/noon.jpg", true)).toBe("/sky/noon.webp");
    expect(pictureAddress("/textures/leaves/blade_0.png", true)).toBe("/textures/leaves/blade_0.webp");
  });
});
