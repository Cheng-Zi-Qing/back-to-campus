import { z } from "zod";
import type { Place } from "./mapPackage";

const spotSchema = z.object({ x: z.number(), z: z.number(), heading: z.number(), pitch: z.number() });
const memorySchema = z.object({ id: z.string(), name: z.string().optional(), note: z.string().optional(), ...spotSchema.partial().shape });
const memoriesSchema = z.object({ places: z.array(memorySchema) });

export type Memory = Readonly<z.infer<typeof memorySchema>>;

export const NO_MEMORIES_STATUS = 204;

export function withMemories(places: readonly Place[], memories: readonly Memory[]): Place[] {
  const landmarks = places.map((place) => ({ ...place, ...spotOf(memories.find(({ id }) => id === place.id)) }));
  const own = memories.filter(({ id }) => !places.some((place) => place.id === id)).flatMap((memory) => {
    const spot = spotOf(memory);
    return spot === undefined ? [] : [{ id: memory.id, name: memory.name ?? memory.id, note: memory.note ?? "", detail: "measured" as const, ...spot }];
  });
  return [...landmarks, ...own];
}

export async function loadMemories(schoolId: string): Promise<readonly Memory[]> {
  if (!import.meta.env.DEV) return [];
  const response = await fetch(`/memories/${schoolId}`);
  if (response.status === NO_MEMORIES_STATUS) return [];
  if (!response.ok) throw new Error(`Memories of ${schoolId} failed with status ${response.status}`);
  return memoriesSchema.parse(await response.json()).places;
}

function spotOf(memory: Memory | undefined): z.infer<typeof spotSchema> | undefined {
  return spotSchema.safeParse(memory).data;
}
