import type { WalkWorld } from "../walk/walker";
import type { HeightGrid } from "./heightGrid";

const HIGHEST_TERRACE_METERS = 1.5;
type Ground = Pick<HeightGrid, "heightAt">;

export const lampFooting = (terrain: Ground, surfaceAt: WalkWorld["surfaceAt"]): Ground => ({
  heightAt: (x, z) => surfaceAt(x, z, terrain.heightAt(x, z) + HIGHEST_TERRACE_METERS),
});
