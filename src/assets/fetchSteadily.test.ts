import { describe, expect, it } from "vitest";
import { fetchSteadily } from "./fetchSteadily";

const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);
const stalled = (signal: AbortSignal): Response => new Response(new ReadableStream({
  start(controller) {
    controller.enqueue(bytes("ha"));
    signal.addEventListener("abort", () => controller.error(new Error("aborted")));
  },
}));

describe("fetching over a connection that hangs", () => {
  it("starts again when nothing arrives any more, and gives the whole file", async () => {
    let calls = 0;
    const send = async (_: string, { signal }: { signal: AbortSignal }): Promise<Response> => {
      calls += 1;
      return calls === 1 ? stalled(signal) : new Response(bytes("hawkeye"), { headers: { "content-type": "text/plain" } });
    };
    const response = await fetchSteadily("/file", { send, stallMs: 5 });
    expect(await response.text()).toBe("hawkeye");
    expect(response.headers.get("content-type")).toBe("text/plain");
    expect(calls).toBe(2);
  });

  it("gives up after a few tries and says which file", async () => {
    let calls = 0;
    const send = async (_: string, { signal }: { signal: AbortSignal }): Promise<Response> => {
      calls += 1;
      return stalled(signal);
    };
    await expect(fetchSteadily("/file", { send, stallMs: 2 })).rejects.toThrow("/file");
    expect(calls).toBe(3);
  });

  it("hands on an answer that says no, without asking again", async () => {
    let calls = 0;
    const send = async (): Promise<Response> => {
      calls += 1;
      return new Response("gone", { status: 404 });
    };
    expect((await fetchSteadily("/file", { send, stallMs: 50 })).status).toBe(404);
    expect(calls).toBe(1);
  });
});
