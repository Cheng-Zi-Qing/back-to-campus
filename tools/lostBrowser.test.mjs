import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { watchForLoss } from "./lostBrowser.mjs";

const fakeBrowser = () => {
  const browser = new EventEmitter();
  browser.close = vi.fn(async (reason) => { browser.emit("disconnected"); return reason; });
  return browser;
};

describe("a browser that dies during the work", () => {
  it("is told, so that the script does not keep the turn while it waits for nothing", () => {
    const onLost = vi.fn();
    const browser = watchForLoss(fakeBrowser(), onLost);
    browser.emit("disconnected");
    expect(onLost).toHaveBeenCalledOnce();
  });

  it("is not reported when the script closes it", async () => {
    const onLost = vi.fn();
    const browser = watchForLoss(fakeBrowser(), onLost);
    expect(await browser.close("done")).toBe("done");
    expect(onLost).not.toHaveBeenCalled();
  });
});
