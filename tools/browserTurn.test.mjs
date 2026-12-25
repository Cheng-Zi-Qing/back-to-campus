import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { giveBack, tryTurn } from "./browserTurn.mjs";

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

  it("does not wait for a process that is gone", () => {
    const file = lockFile();
    writeFileSync(file, "11");
    expect(tryTurn(file, { pid: 12, isAlive: () => false })).toBe(true);
  });

  it("gives back only its own turn", () => {
    const file = lockFile();
    tryTurn(file, { pid: 11, isAlive: () => true });
    giveBack(file, 12);
    expect(tryTurn(file, { pid: 12, isAlive: () => true })).toBe(false);
  });
});
