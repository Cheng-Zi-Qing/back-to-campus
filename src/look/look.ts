export type Look = "real" | "drawn";
type Pose = Readonly<{ x: number; z: number; heading: number; pitch: number }>;

const LOOK_KEY = "look";

export const lookFrom = (search: string): Look => (new URLSearchParams(search).get(LOOK_KEY) === "drawn" ? "drawn" : "real");

export const otherLook = (look: Look): Look => (look === "drawn" ? "real" : "drawn");

export function addressInLook(address: string, look: Look, { x, z, heading, pitch }: Pose): string {
  const next = new URL(address);
  if (look === "real") next.searchParams.delete(LOOK_KEY);
  else next.searchParams.set(LOOK_KEY, look);
  next.hash = [x.toFixed(2), z.toFixed(2), heading.toFixed(3), pitch.toFixed(3)].join(",");
  return next.href;
}
