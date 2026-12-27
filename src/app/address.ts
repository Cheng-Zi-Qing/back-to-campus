import type { Place } from "../world/mapPackage";

export type Pose = Pick<Place, "x" | "z" | "heading" | "pitch">;

export function poseFrom(hash: string): Pose | undefined {
  const [x, z, heading, pitch] = hash.slice(1).split(",").filter(Boolean).map(Number);
  if (x === undefined || z === undefined || heading === undefined || pitch === undefined) return undefined;
  return { x, z, heading, pitch };
}

export const asksFor = (search: string, tool: "inspect" | "film" | "eyes"): boolean => new URLSearchParams(search).has(tool);
