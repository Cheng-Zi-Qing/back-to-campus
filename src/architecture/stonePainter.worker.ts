import { paintStone, STONE_PIXELS } from "./paintStone";
import type { StonePaint } from "./paintStone";

export type StoneOrder = Readonly<{ id: number; paint: StonePaint }>;
export type PaintedStone = Readonly<{ id: number; color: ImageBitmap; relief: ImageBitmap }>;

function sheetOf(size: number): OffscreenCanvasRenderingContext2D {
  const context = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("stonePainter.noCanvas: the worker has no 2D canvas");
  return context;
}

const upsideDown = ({ canvas }: OffscreenCanvasRenderingContext2D): Promise<ImageBitmap> => createImageBitmap(canvas, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });

self.addEventListener("message", async ({ data: { id, paint } }: MessageEvent<StoneOrder>) => {
  const { size = STONE_PIXELS } = paint;
  const sheets = { color: sheetOf(size), relief: sheetOf(size) };
  paintStone(sheets, paint);
  const [color, relief] = await Promise.all([upsideDown(sheets.color), upsideDown(sheets.relief)]);
  const painted: PaintedStone = { id, color, relief };
  self.postMessage(painted, { transfer: [color, relief] });
});
