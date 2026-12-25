import { NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";
import { arrivesIn } from "../assets/loadPicture";
import { requirePresent } from "../invariant";
import type { StonePaint } from "./paintStone";
import type { PaintedStone, StoneOrder } from "./stonePainter.worker";

const PAINTERS = 2;
const SHARPNESS = 16;
const MIDDLE_GRAY = "#808080";

type Waiting = Readonly<{ done: (painted: PaintedStone) => void; fail: (reason: Error) => void }>;
const waiting = new Map<number, Waiting>();
const painters: Worker[] = [];
let orders = 0;

function painterFor(order: number): Worker {
  const seat = order % PAINTERS;
  const known = painters[seat];
  if (known !== undefined) return known;
  const painter = new Worker(new URL("./stonePainter.worker.ts", import.meta.url), { type: "module" });
  painter.addEventListener("message", ({ data: painted }: MessageEvent<PaintedStone>) => {
    waiting.get(painted.id)?.done(painted);
    waiting.delete(painted.id);
  });
  painter.addEventListener("error", ({ message }) => {
    for (const [id, { fail }] of waiting) if (id % PAINTERS === seat) fail(new Error(`stonePainter.failed: ${message}`));
  });
  painters[seat] = painter;
  return painter;
}

function painted(paint: StonePaint): Promise<PaintedStone> {
  const id = orders++;
  return new Promise((done, fail) => {
    waiting.set(id, { done, fail });
    const order: StoneOrder = { id, paint };
    painterFor(id).postMessage(order);
  });
}

export function stoneSoon(paint: StonePaint): Readonly<{ color: Texture; relief: Texture }> {
  const [first] = paint.blocks;
  const color = plain(first === undefined ? paint.mortar : `hsl(${first.hue} ${first.saturation}% ${first.light}%)`, SRGBColorSpace);
  const relief = plain(MIDDLE_GRAY, NoColorSpace);
  const stone = painted(paint);
  arrivesIn(color, stone.then((sheets) => sheets.color));
  arrivesIn(relief, stone.then((sheets) => sheets.relief));
  return { color, relief };
}

function plain(tone: string, colorSpace: typeof SRGBColorSpace | typeof NoColorSpace): Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [1, 1];
  const pen = requirePresent(canvas.getContext("2d"), "2D canvas context");
  pen.fillStyle = tone;
  pen.fillRect(0, 0, 1, 1);
  const texture: Texture = new Texture(canvas);
  texture.flipY = false;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = SHARPNESS;
  texture.needsUpdate = true;
  return texture;
}
