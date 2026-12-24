export type WindMove = Readonly<{ what: string; toward: number }>;

export const WIND_TOWARD = 0.55;

export const alongWind = (toward: number, length: number): string => `vec2(${(Math.cos(toward) * length).toFixed(5)}, ${(Math.sin(toward) * length).toFixed(5)})`;
export const waveAngles = (angles: readonly number[]): string[] => angles.map((angle) => angle.toFixed(4));
