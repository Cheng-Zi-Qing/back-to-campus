import type { Area } from "./mapPackage";

export const DRAWN_CELL_METERS = 2;

type Search = Readonly<{ area: Area; level: number; least: number }>;

export function slumpedCells(heightAt: (x: number, z: number) => number, { area, level, least }: Search): Area[] {
  const starts = (from: number, to: number): number[] => {
    const first = Math.floor(from / DRAWN_CELL_METERS) * DRAWN_CELL_METERS;
    return Array.from({ length: Math.ceil((to - first) / DRAWN_CELL_METERS) }, (_, index) => first + index * DRAWN_CELL_METERS);
  };
  return starts(area.north, area.south).flatMap((north) => starts(area.west, area.east).flatMap((west) => {
    const [east, south] = [west + DRAWN_CELL_METERS, north + DRAWN_CELL_METERS];
    const corners = [heightAt(west, north), heightAt(east, north), heightAt(west, south), heightAt(east, south)];
    return Math.min(...corners) < level - least ? [{ west, east, north, south }] : [];
  }));
}

export const drawnHeight = (heightAt: (x: number, z: number) => number) => (x: number, z: number): number => {
  const [west, north] = [x, z].map((along) => Math.floor(along / DRAWN_CELL_METERS) * DRAWN_CELL_METERS) as [number, number];
  const [acrossX, acrossZ] = [(x - west) / DRAWN_CELL_METERS, (z - north) / DRAWN_CELL_METERS];
  const along = (row: number): number => heightAt(west, row) * (1 - acrossX) + heightAt(west + DRAWN_CELL_METERS, row) * acrossX;
  return along(north) * (1 - acrossZ) + along(north + DRAWN_CELL_METERS) * acrossZ;
};
