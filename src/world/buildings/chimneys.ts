import { createSeededRandom, randomBetween } from "../../random";
import type { Building } from "../mapPackage";
import { shaded, tintOf, writeBox } from "./meshWriter";
import type { BoxSpan, Frame, Writers } from "./meshWriter";
import type { RoofRect } from "./roofRects";

type ChimneyRoof = Readonly<{ rect: RoofRect; eaves: number; rise: number; isHipped: boolean }>;
type Chimney = BoxSpan & Readonly<{ tint: string }>;

const SHARE = 0.72;
const SEED_STEP = 7919;
const SIZE = { along: 0.9, across: 0.6, above: [0.7, 1.3] } as const;
const FROM_GABLE = 0.9;
const LEAST_WIDTH = 5;
const BURIED = 0.3;
const CAP = { high: 0.12, past: 0.07 } as const;
const BRICKS = ["#7d4a3d", "#6c4036", "#8c6350", "#80776c"] as const;
const CAP_TINT = tintOf("#8d877c");

export function planChimney({ id, type, look }: Pick<Building, "id" | "type" | "look">, { rect, eaves, rise, isHipped }: ChimneyRoof): Chimney | null {
  if (look?.chimney !== undefined) return chimneyAt(look.chimney, { rect, eaves, rise });
  const random = createSeededRandom(id * SEED_STEP + 1);
  if (type !== "house" || (look !== null && look !== undefined) || rect.width < LEAST_WIDTH || random() > SHARE) return null;
  const reach = Math.max(0, isHipped ? (rect.length - rect.width) / 2 : rect.length / 2 - FROM_GABLE);
  const along = reach * randomBetween(random, 0.3, 1) * (random() < 0.5 ? -1 : 1);
  const across = rect.width * randomBetween(random, -0.12, 0.12);
  return {
    left: along - SIZE.along / 2, right: along + SIZE.along / 2, back: across - SIZE.across / 2, front: across + SIZE.across / 2,
    bottom: eaves + rise - ((Math.abs(across) + SIZE.across / 2) * rise) / (rect.width / 2) - BURIED, top: eaves + rise + randomBetween(random, ...SIZE.above), tint: BRICKS[Math.floor(random() * BRICKS.length)] ?? BRICKS[0],
  };
}

type Spotted = NonNullable<NonNullable<Building["look"]>["chimney"]>;

function chimneyAt({ x, z, above }: Spotted, { rect, eaves, rise }: Pick<ChimneyRoof, "rect" | "eaves" | "rise">): Chimney {
  const [dx, dz] = [x - rect.x, z - rect.z];
  const [along, across] = [dx * rect.alongX + dz * rect.alongZ, dz * rect.alongX - dx * rect.alongZ];
  return { left: along - SIZE.along / 2, right: along + SIZE.along / 2, back: across - SIZE.across / 2, front: across + SIZE.across / 2, bottom: eaves - BURIED, top: eaves + rise + above, tint: BRICKS[0] };
}

export function writeChimney(writers: Writers, { x, z, alongX, alongZ }: RoofRect, { tint, ...stack }: Chimney): void {
  const frame: Frame = { at: (along, y, out) => [x + alongX * along - alongZ * out, y, z + alongZ * along + alongX * out] };
  const { high, past } = CAP;
  writeBox(writers.brick, frame, stack, tintOf(tint));
  writeBox(writers.concrete, frame, { left: stack.left - past, right: stack.right + past, back: stack.back - past, front: stack.front + past, bottom: stack.top, top: stack.top + high }, CAP_TINT);
  writeBox(writers.paint, frame, { left: stack.left + 0.2, right: stack.right - 0.2, back: stack.back + 0.14, front: stack.front - 0.14, bottom: stack.top + high, top: stack.top + high + 0.25 }, shaded(tintOf(tint), 0.7));
}
