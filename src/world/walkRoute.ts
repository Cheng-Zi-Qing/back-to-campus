import type { WalkWorld } from "../walk/walker";

export type RoutePoint = readonly [x: number, z: number];
export type RouteFault = Readonly<{ x: number; z: number; what: "blocked" | "drop" | "rise"; meters: number }>;
const STRIDE = 0.2;
const HIGHEST_STEP = 0.45;

export function walkRoute(world: WalkWorld, route: readonly RoutePoint[], startY: number): Readonly<{ faults: readonly RouteFault[]; endY: number }> {
  const spots = route.slice(1).flatMap(([toX, toZ], index): readonly RoutePoint[] => {
    const [fromX, fromZ] = route[index] ?? [toX, toZ];
    const strides = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / STRIDE));
    return Array.from({ length: strides }, (_, stride) => [fromX + ((toX - fromX) * (stride + 1)) / strides, fromZ + ((toZ - fromZ) * (stride + 1)) / strides] as const);
  });
  return spots.reduce<Readonly<{ faults: readonly RouteFault[]; endY: number }>>(({ faults, endY }, [x, z]) => {
    const next = world.surfaceAt(x, z, endY);
    const step = next - endY;
    const found: readonly RouteFault[] = [
      ...(world.isBlocked(x, z, endY) ? [{ x, z, what: "blocked", meters: 0 } as const] : []),
      ...(Math.abs(step) > HIGHEST_STEP ? [{ x, z, what: step > 0 ? "rise" : "drop", meters: Math.abs(step) } as const] : []),
    ];
    return { faults: [...faults, ...found], endY: next };
  }, { faults: [], endY: world.surfaceAt(...(route[0] ?? [0, 0]), startY) });
}
