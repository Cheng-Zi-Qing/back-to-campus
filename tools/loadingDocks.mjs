import { existsSync, readFileSync } from "node:fs";

const SAME_EDGE = 1.5;

export function withoutLoadingDocks(faults, docks, isDrop = ({ kind }) => kind === "ends in the air") {
  for (const { x, z, evidence } of docks) if ((evidence ?? "").trim() === "") throw new Error(`the loading dock at ${x},${z} has no evidence`);
  return faults.filter((fault) => !isDrop(fault) || !docks.some((dock) => Math.hypot(dock.x - fault.x, dock.z - fault.z) < SAME_EDGE));
}

export function loadingDocksOf(schoolId) {
  const file = `schools/${schoolId}/school.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).loadingDocks ?? [] : [];
}
