import { existsSync, readFileSync } from "node:fs";

const SAME_EDGE = 1.5;

export function withoutLoadingDocks(faults, docks) {
  for (const { x, z, evidence } of docks) if ((evidence ?? "").trim() === "") throw new Error(`the loading dock at ${x},${z} has no evidence`);
  return faults.filter(({ kind, x, z }) => kind !== "ends in the air" || !docks.some((dock) => Math.hypot(dock.x - x, dock.z - z) < SAME_EDGE));
}

export function loadingDocksOf(schoolId) {
  const file = `schools/${schoolId}/school.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).loadingDocks ?? [] : [];
}
