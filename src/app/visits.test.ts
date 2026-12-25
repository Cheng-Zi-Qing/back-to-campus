import { describe, expect, it } from "vitest";
import { countVisit } from "./visits";

const SCHOOL = { schoolId: "ui", isAutomated: false };
function createSite(visits = 41): Readonly<{ methods: string[]; ask: typeof fetch }> {
  const methods: string[] = [];
  let total = visits;
  return { methods, ask: async (_, options) => {
    methods.push(options?.method ?? "GET");
    if (options?.method === "POST") total += 1;
    return Response.json({ data: { visits: total } });
  } };
}
function createMemory(): Pick<Storage, "getItem" | "setItem"> {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value); } };
}

describe("counting a visit", () => {
  it("counts a browser once, and only reads after that", async () => {
    const [site, memory] = [createSite(), createMemory()];
    expect(await countVisit(SCHOOL, { memory, ask: site.ask })).toBe(42);
    expect(await countVisit(SCHOOL, { memory, ask: site.ask })).toBe(42);
    expect(site.methods).toEqual(["POST", "GET"]);
  });

  it("does not count a browser that is driven by a program", async () => {
    const site = createSite();
    expect(await countVisit({ ...SCHOOL, isAutomated: true }, { memory: createMemory(), ask: site.ask })).toBe(41);
    expect(site.methods).toEqual(["GET"]);
  });

  it("stays silent where nobody counts, and tries again next time", async () => {
    const memory = createMemory();
    const nobody: typeof fetch = async () => new Response("<!doctype html>", { status: 404 });
    const offline: typeof fetch = async () => { throw new TypeError("offline"); };
    expect(await countVisit(SCHOOL, { memory, ask: nobody })).toBeUndefined();
    expect(await countVisit(SCHOOL, { memory, ask: offline })).toBeUndefined();
    expect(await countVisit(SCHOOL, { memory, ask: createSite().ask })).toBe(42);
  });
});
