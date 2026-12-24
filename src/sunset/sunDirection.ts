export type Direction = Readonly<{ x: number; y: number; z: number }>;
export type SunAngles = Readonly<{ azimuthDegrees: number; elevationDegrees: number }>;

const RADIANS_PER_DEGREE = Math.PI / 180;

export function sunDirection({ azimuthDegrees, elevationDegrees }: SunAngles): Direction {
  const azimuth = azimuthDegrees * RADIANS_PER_DEGREE;
  const elevation = elevationDegrees * RADIANS_PER_DEGREE;
  const horizontal = Math.cos(elevation);
  return {
    x: horizontal * Math.sin(azimuth),
    y: Math.sin(elevation),
    z: -horizontal * Math.cos(azimuth),
  };
}
