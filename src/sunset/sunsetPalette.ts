import { sunDirection } from "./sunDirection";

export const SUN_ANGLES = { azimuthDegrees: 257, elevationDegrees: 4.2 } as const;
export const SUN = sunDirection(SUN_ANGLES);
