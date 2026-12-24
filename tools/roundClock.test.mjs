import { existsSync, rmSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { startClock, stopClock } from "./roundClock.mjs";

const SCHOOL = "clock-test";
afterEach(() => rmSync(`data/raw/loop/${SCHOOL}-started`, { force: true }));

it("times a round once, and knows nothing about a round that was never started", () => {
  expect(stopClock(SCHOOL)).toBeUndefined();
  startClock(SCHOOL);
  startClock(SCHOOL);
  expect(stopClock(SCHOOL)).toBe(0);
  expect(existsSync(`data/raw/loop/${SCHOOL}-started`)).toBe(false);
});
