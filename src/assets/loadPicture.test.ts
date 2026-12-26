import { afterEach, describe, expect, it, vi } from "vitest";
import { pictureSoon, picturesArrived } from "./loadPicture";

afterEach(() => vi.unstubAllGlobals());

describe("a picture that is still on its way", () => {
  it("can be used at once and gets its contents when it arrives", async () => {
    const bitmap = { width: 2 };
    vi.stubGlobal("fetch", async () => new Response("bytes"));
    vi.stubGlobal("createImageBitmap", async () => bitmap);
    const texture = pictureSoon("/textures/brick.jpg");
    expect(texture.image).toBeNull();
    await picturesArrived();
    expect(texture.image).toBe(bitmap);
    expect(texture.version).toBe(1);
  });

  it("tells whoever waits when it cannot be had", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    pictureSoon("/textures/lost.jpg");
    await expect(picturesArrived()).rejects.toThrow("/textures/lost.jpg");
  });
});
