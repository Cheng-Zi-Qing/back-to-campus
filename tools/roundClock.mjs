import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const FOLDER = "data/raw/loop";
const MINUTE = 60_000;
const fileOf = (schoolId) => `${FOLDER}/${schoolId}-started`;

export function startClock(schoolId) {
  if (existsSync(fileOf(schoolId))) return;
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(fileOf(schoolId), String(Date.now()));
}

export function stopClock(schoolId) {
  if (!existsSync(fileOf(schoolId))) return undefined;
  const minutes = Math.round((Date.now() - Number(readFileSync(fileOf(schoolId), "utf8"))) / MINUTE);
  rmSync(fileOf(schoolId));
  return minutes;
}
