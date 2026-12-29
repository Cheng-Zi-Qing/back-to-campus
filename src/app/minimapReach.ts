export const USUAL_REACH = 300;
export const NEAREST_REACH = 120;
export const FARTHEST_REACH = 3000;
const NARROWER_PER_STEP = 1.6;

export const zoomedReach = (reach: number, steps: number): number => Math.min(FARTHEST_REACH, Math.max(NEAREST_REACH, reach / NARROWER_PER_STEP ** steps));

export const canZoom = (reach: number): Readonly<{ isInLeft: boolean; isOutLeft: boolean }> => ({ isInLeft: reach > NEAREST_REACH, isOutLeft: reach < FARTHEST_REACH });
