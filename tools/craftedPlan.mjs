import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { startLoader } from "./craftedParts.mjs";

const LETTERS_OF_VERSION = 12;

export async function craftedPlanOf(schoolId) {
  const home = `schools/${schoolId}/landmarks`;
  if (!existsSync(`${home}/nearStart.ts`)) return undefined;
  const server = await startLoader();
  try {
    const { landmarks } = await server.ssrLoadModule(`/${home}/index.ts`);
    const { writeCraftedPlan } = await server.ssrLoadModule("/src/app/craftedPlan.ts");
    const text = writeCraftedPlan(landmarks);
    return { text, version: createHash("sha256").update(text).digest("hex").slice(0, LETTERS_OF_VERSION) };
  } finally {
    await server.close();
  }
}
