type Spot = Readonly<{ x: number; y: number; z: number }>;
export type Planned = Readonly<{ middle: Spot; reach: number; show: (meters: number) => void }>;
export type Planner = Readonly<{ plan: (thing: Planned) => void; follow: (viewer: Spot, shareOfView?: number) => void; showWhole: () => void }>;

const PLAN_AGAIN_METERS = 5;
const apart = (one: Spot, other: Spot): number => Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z);

export function createPlanner(): Planner {
  const things: Planned[] = [];
  let plannedFrom: (Spot & Readonly<{ shareOfView: number }>) | undefined;
  return {
    plan: (thing) => {
      things.push(thing);
      plannedFrom = undefined;
    },
    follow: ({ x, y, z }, shareOfView = 1) => {
      const viewer = { x, y, z, shareOfView };
      if (plannedFrom?.shareOfView === shareOfView && apart(viewer, plannedFrom) < PLAN_AGAIN_METERS) return;
      plannedFrom = viewer;
      for (const { middle, reach, show } of things) show(Math.max(0, apart(viewer, middle) - reach) * shareOfView);
    },
    showWhole: () => {
      plannedFrom = undefined;
      for (const { show } of things) show(0);
    },
  };
}
