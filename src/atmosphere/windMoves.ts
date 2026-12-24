import { GRASS_MOVES } from "../assets/grass/grassBlades";
import { LAKE_WAVES_TOWARD } from "../world/lakeSurface";
import { RIVER_WAVES_TOWARD } from "../world/riverSurface";
import { TREE_MOVES } from "../world/trees";
import { cloudsToward } from "./cloudDrift";
import type { WindMove } from "./prevailingWind";
import { WEATHER } from "./weather";

export type SeenMoves = Readonly<{ ground: readonly WindMove[]; clouds: readonly WindMove[]; cloudsTurnBack: boolean }>;

const waves = (what: string, angles: readonly number[]): WindMove[] => angles.map((toward) => ({ what, toward }));

export const windMoves = (cloudsTurnBack: boolean): SeenMoves => ({
  ground: [...GRASS_MOVES, ...TREE_MOVES, ...waves("river waves", RIVER_WAVES_TOWARD), ...waves("lake waves", LAKE_WAVES_TOWARD)],
  clouds: [WEATHER.day, WEATHER.sunset].map(({ visibleSun }) => ({ what: `clouds seen toward ${visibleSun.azimuthDegrees}°`, toward: cloudsToward(visibleSun.azimuthDegrees) })),
  cloudsTurnBack,
});
