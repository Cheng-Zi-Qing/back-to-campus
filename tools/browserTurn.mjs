import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const lockOf = (work) => join(tmpdir(), `back-to-campus-${work}.lock`);
export const HEAVY_WORK = { browser: "browser", mapBuild: "check", check: "check" };
const HELD_BY_PARENT = "BACK_TO_CAMPUS_TURN";
export const underTurn = (work, env = process.env) => ({ ...env, [HELD_BY_PARENT]: work });
export const isUnderTurn = (work, env = process.env) => env[HELD_BY_PARENT] === work;
const LOOK_AGAIN_MS = 500;
const CLOCK_DIGITS = 15;
const MINUTE_MS = 60_000;
const TELL_EVERY_MS = 2 * MINUTE_MS;
const TELL_FIRST_MS = 20_000;
const BROWSER_LIMIT_MS = 45 * MINUTE_MS;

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

export const waitingLine = ({ work, holder, command, heldMs, ahead }) =>
  `waiting for the ${work}: ${holder === undefined ? "nobody has it" : `process ${holder}, ${command}, has it for ${Math.floor(heldMs / MINUTE_MS)} min`}, ${ahead} more before this one\n`;

function tellWhoHolds(work, { lock, queue }) {
  try {
    const holder = holderOf(lock);
    const heldMs = holder === undefined ? 0 : Date.now() - statSync(lock).mtimeMs;
    const command = holder === undefined ? "" : spawnSync("ps", ["-o", "command=", "-p", String(holder)], { encoding: "utf8" }).stdout.trim();
    const names = readdirSync(queue).toSorted();
    process.stderr.write(waitingLine({ work, holder, command, heldMs, ahead: names.findIndex((name) => name.endsWith(`-${process.pid}`)) }));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function limitTurn(work) {
  setTimeout(() => {
    process.stderr.write(`turn.tooLong: ${work} held for ${BROWSER_LIMIT_MS / MINUTE_MS} min, given back so that others can go on; split the work or find out what hangs\n`);
    process.exit(1);
  }, BROWSER_LIMIT_MS).unref();
}

export async function takeTurn(work = HEAVY_WORK.browser) {
  if (isUnderTurn(work)) return;
  const lock = lockOf(work);
  const queue = `${lock}.queue`;
  const isFirstTurn = holderOf(lock) !== process.pid;
  const leave = joinQueue(queue, { pid: process.pid, arrived: Date.now() });
  process.once("exit", leave);
  let tellAt = Date.now() + TELL_FIRST_MS;
  while (!mayGo(lock, queue, { pid: process.pid, isAlive: isRunning })) {
    if (Date.now() >= tellAt) {
      tellWhoHolds(work, { lock, queue });
      tellAt = Date.now() + TELL_EVERY_MS;
    }
    await pause(LOOK_AGAIN_MS);
  }
  leave();
  process.once("exit", () => giveBack(lock, process.pid));
  if (work === HEAVY_WORK.browser && isFirstTurn) limitTurn(work);
}
