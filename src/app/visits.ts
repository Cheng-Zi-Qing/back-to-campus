import { z } from "zod";

const VISITS_URL = "/api/visits";
const answerSchema = z.object({ data: z.object({ visits: z.number().int().nonnegative() }) });

type Visitor = Readonly<{ schoolId: string; isAutomated: boolean }>;
type Site = Readonly<{ memory: Pick<Storage, "getItem" | "setItem">; ask: typeof fetch }>;

export async function countVisit({ schoolId, isAutomated }: Visitor, { memory, ask }: Site): Promise<number | undefined> {
  const key = `back-to-campus.counted.${schoolId}`;
  const isNew = !isAutomated && memory.getItem(key) === null;
  const answer = await ask(VISITS_URL, { method: isNew ? "POST" : "GET" }).then(async (response) => (response.ok ? response.json() : undefined)).catch(() => undefined);
  const { data: told } = answerSchema.safeParse(answer);
  if (told === undefined) return undefined;
  if (isNew) memory.setItem(key, "yes");
  return told.data.visits;
}
