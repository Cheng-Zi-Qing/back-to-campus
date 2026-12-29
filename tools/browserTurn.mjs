import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const lockOf = (work) => join(tmpdir(), `back-to-campus-${work}.lock`);
export const HEAVY_WORK = { browser: "browser", mapBuild: "map-build", check: "check" };
const LOOK_AGAIN_MS = 500;
const CLOCK_DIGITS = 15;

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

export function joinQueue(folder, { pid, arrived }) {
  mkdirSync(folder, { recursive: true });
  const ticket = join(folder, `${String(arrived).padStart(CLOCK_DIGITS, "0")}-${pid}`);
  writeFileSync(ticket, "");
  return () => rmSync(ticket, { force: true });
}

export function isNext(folder, { pid, isAlive }) {
  const tickets = readdirSync(folder).toSorted().map((name) => ({ name, holder: Number(name.split("-")[1]) }));
  const [waiting, gone] = [tickets.filter(({ holder }) => isAlive(holder)), tickets.filter(({ holder }) => !isAlive(holder))];
  for (const { name } of gone) rmSync(join(folder, name), { force: true });
  return waiting[0]?.holder === pid;
}

export const mayGo = (lock, queue, { pid, isAlive }) => holderOf(lock) === pid || (isNext(queue, { pid, isAlive }) && tryTurn(lock, { pid, isAlive }));

export async function takeTurn(work = HEAVY_WORK.browser) {
  const lock = lockOf(work);
  const queue = `${lock}.queue`;
  const leave = joinQueue(queue, { pid: process.pid, arrived: Date.now() });
  process.once("exit", leave);
  while (!mayGo(lock, queue, { pid: process.pid, isAlive: isRunning })) await pause(LOOK_AGAIN_MS);
  leave();
  process.once("exit", () => giveBack(lock, process.pid));
}
