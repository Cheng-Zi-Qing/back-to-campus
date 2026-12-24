import { z } from "zod";

export const GRAIN_SIZE_RANGE = { min: 0.4, max: 2.5 } as const;
export const GRAIN_DEPTH_RANGE = { min: 0, max: 2.5 } as const;

const stoneTuningSchema = z.object({
  grainSize: z.number().min(GRAIN_SIZE_RANGE.min).max(GRAIN_SIZE_RANGE.max),
  grainDepth: z.number().min(GRAIN_DEPTH_RANGE.min).max(GRAIN_DEPTH_RANGE.max),
});
export type StoneTuning = Readonly<z.infer<typeof stoneTuningSchema>>;

export const APPROVED_STONE_TUNING: StoneTuning = { grainSize: 1, grainDepth: 1.1 };

export function parseStoneTuning(text: string): StoneTuning | null {
  try {
    return stoneTuningSchema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}
