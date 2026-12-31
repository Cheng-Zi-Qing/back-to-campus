import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { giveBack, HEAVY_WORK, isNext, isUnderTurn, joinQueue, mayGo, tryTurn, underTurn, waitingLine } from "./browserTurn.mjs";

const lockFile = () => join(mkdtempSync(join(tmpdir(), "turn-")), "lock");

describe("one browser at a time", () => {
  it("lets the second one wait until the first is done", () => {
    const file = lockFile();
    expect(tryTurn(file, { pid: 11, isAlive: () => true })).toBe(true);
    expect(tryTurn(file, { pid: 12, isAlive: () => true })).toBe(false);
    giveBack(file, 11);
    expect(tryTurn(file, { pid: 12, isAlive: () => true })).toBe(true);
  });

  it("lets one process open several browsers", () => {
    const file = lockFile();
    tryTurn(file, { pid: 11, isAlive: () => true });
    expect(tryTurn(file, { pid: 11, isAlive: () => true })).toBe(true);
  });

  it("does not send the one whose turn it is to the back of the queue", () => {
    const [file, folder] = [lockFile(), mkdtempSync(join(tmpdir(), "queue-"))];
    tryTurn(file, { pid: 11, isAlive: () => true });
    joinQueue(folder, { pid: 12, arrived: 1000 });
    joinQueue(folder, { pid: 11, arrived: 2000 });
    expect(mayGo(file, folder, { pid: 11, isAlive: () => true })).toBe(true);
    expect(mayGo(file, folder, { pid: 12, isAlive: () => true })).toBe(false);
  });

  it("keeps the one who came later waiting while the turn is free", () => {
    const [file, folder] = [lockFile(), mkdtempSync(join(tmpdir(), "queue-"))];
    joinQueue(folder, { pid: 12, arrived: 1000 });
    joinQueue(folder, { pid: 11, arrived: 2000 });
    expect(mayGo(file, folder, { pid: 11, isAlive: () => true })).toBe(false);
    expect(mayGo(file, folder, { pid: 12, isAlive: () => true })).toBe(true);
  });

  it("does not wait for a process that is gone", () => {
    const file = lockFile();
    writeFileSync(file, "11");
    expect(tryTurn(file, { pid: 12, isAlive: () => false })).toBe(true);
  });

  it("serves the one who came first", () => {
    const folder = mkdtempSync(join(tmpdir(), "queue-"));
    joinQueue(folder, { pid: 30, arrived: 1000 });
    joinQueue(folder, { pid: 4, arrived: 2000 });
    expect([30, 4].map((pid) => isNext(folder, { pid, isAlive: () => true }))).toEqual([true, false]);
    expect(isNext(folder, { pid: 4, isAlive: (pid) => pid === 4 })).toBe(true);
  });

  it("forgets a process that is gone, even when its number is given out again later", () => {
    const folder = mkdtempSync(join(tmpdir(), "queue-"));
    joinQueue(folder, { pid: 30, arrived: 1000 });
    joinQueue(folder, { pid: 4, arrived: 2000 });
    isNext(folder, { pid: 4, isAlive: (pid) => pid === 4 });
    expect(isNext(folder, { pid: 4, isAlive: () => true })).toBe(true);
  });

  it("lets the next one go when the first leaves the queue", () => {
    const folder = mkdtempSync(join(tmpdir(), "queue-"));
    const leave = joinQueue(folder, { pid: 30, arrived: 1000 });
    joinQueue(folder, { pid: 4, arrived: 2000 });
    leave();
    expect(isNext(folder, { pid: 4, isAlive: () => true })).toBe(true);
  });

  it("gives back only its own turn", () => {
    const file = lockFile();
    tryTurn(file, { pid: 11, isAlive: () => true });
    giveBack(file, 12);
    expect(tryTurn(file, { pid: 12, isAlive: () => true })).toBe(false);
  });

  it("tells the ones who wait who is at work, and for how long", () => {
    const line = waitingLine({ work: "browser", holder: 11, command: "node tools/shadows.mjs ui", heldMs: 23 * 60_000 + 40_000, ahead: 2 });
    expect(line).toBe("waiting for the browser: process 11, node tools/shadows.mjs ui, has it for 23 min, 2 more before this one\n");
  });

  it("keeps the tests, the check and a map build out of each other's way, but lets a browser work beside them", () => {
    expect(HEAVY_WORK.mapBuild).toBe(HEAVY_WORK.check);
    expect(HEAVY_WORK.browser).not.toBe(HEAVY_WORK.check);
  });

  it("does not let the tests wait for the check that started them", () => {
    const env = underTurn(HEAVY_WORK.check, { PATH: "/bin" });
    expect(env.PATH).toBe("/bin");
    expect(isUnderTurn(HEAVY_WORK.check, env)).toBe(true);
    expect(isUnderTurn(HEAVY_WORK.browser, env)).toBe(false);
    expect(isUnderTurn(HEAVY_WORK.check, { PATH: "/bin" })).toBe(false);
  });

  it("does not name a holder when the turn is between two hands", () => {
    expect(waitingLine({ work: "browser", holder: undefined, command: "", heldMs: 0, ahead: 0 })).toBe("waiting for the browser: nobody has it, 0 more before this one\n");
  });
});
