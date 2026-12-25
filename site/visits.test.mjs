import { describe, expect, it } from "vitest";
import { answerVisits } from "./visits.mjs";

const PAGE = "https://ui.example.dev";
const counterFrom = (start) => {
  let visits = start;
  return { read: async () => visits, add: async () => (visits += 1) };
};
const ask = (method, { origin = PAGE, path = "/api/visits" } = {}) => new Request(`${PAGE}${path}`, { method, headers: origin === undefined ? {} : { origin } });

describe("the count of visits", () => {
  it("can be read without being changed", async () => {
    const counter = counterFrom(7);
    await answerVisits(ask("GET"), counter);
    expect(await (await answerVisits(ask("GET"), counter)).json()).toEqual({ data: { visits: 7 } });
  });

  it("goes up by one when somebody comes", async () => {
    expect(await (await answerVisits(ask("POST"), counterFrom(7))).json()).toEqual({ data: { visits: 8 } });
  });

  it("is not moved by another website", async () => {
    const counter = counterFrom(7);
    const answer = await answerVisits(ask("POST", { origin: "https://elsewhere.example" }), counter);
    expect([answer.status, (await answer.json()).error.code, await counter.read()]).toEqual([403, "visits.foreign_origin", 7]);
  });

  it("answers nothing else", async () => {
    expect((await answerVisits(ask("GET", { path: "/api/other" }), counterFrom(7))).status).toBe(404);
    expect((await answerVisits(ask("DELETE"), counterFrom(7))).status).toBe(405);
  });
});
