const COMPASS = ["north", "east", "south", "west"] as const;
export type Compass = (typeof COMPASS)[number];

export function compassOf(outX: number, outZ: number): Compass {
  const quarter = Math.round(Math.atan2(outX, -outZ) / (Math.PI / 2));
  return COMPASS[(quarter + COMPASS.length) % COMPASS.length] ?? "north";
}
