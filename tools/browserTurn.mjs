import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const LOCK = join(tmpdir(), "back-to-campus-browser.lock");
const LOOK_AGAIN_MS = 500;

const holderOf = (file) => (existsSync(file) ? Number(readFileSync(file, "utf8")) : undefined);

const isRunning = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === "ESRCH") return false;
    throw error;
  }
};

export function tryTurn(file, { pid, isAlive }) {
  const holder = holderOf(file);
  if (holder === pid) return true;
  if (holder !== undefined && holder !== 0 && !isAlive(holder)) rmSync(file, { force: true });
  try {
    writeFileSync(file, String(pid), { flag: "wx" });
    return true;
  } catch (error) {
    if (error.code === "EEXIST") return false;
    throw error;
  }
}

export function giveBack(file, pid) {
  if (holderOf(file) === pid) rmSync(file, { force: true });
}

export async function takeTurn() {
  while (!tryTurn(LOCK, { pid: process.pid, isAlive: isRunning })) await pause(LOOK_AGAIN_MS);
  process.once("exit", () => giveBack(LOCK, process.pid));
}
