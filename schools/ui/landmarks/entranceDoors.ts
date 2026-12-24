import type { WallDoor } from "../../../src/architecture/wallDoors";
import { CARVER_ID } from "./carver";
import { HANSEN_ID } from "./hansen";
import { INDOOR_TRACK_ID } from "./indoorTrack";

export const SEAMANS_CENTER_ID = 125702885;
export const ENTRANCE_DOORS: ReadonlyMap<number, readonly WallDoor[]> = new Map([
  [CARVER_ID, [
    { x: -1564.64, z: -216.77, out: [-0.425, 0.905], floor: 4.86 },
    { x: -1558.56, z: -213.92, out: [-0.425, 0.905], floor: 4.86 },
    { x: -1593.47, z: -240.43, out: [-0.945, 0.327], floor: 4.9 },
    { x: -1590.72, z: -281.87, out: [-0.907, -0.421], floor: 4.9 },
    { x: -1542.73, z: -370.08, out: [-0.93, 0.367], floor: -2.66 },
    { x: -1474.63, z: -305.21, out: [0.945, -0.327], floor: 4.88 },
  ]],
  [INDOOR_TRACK_ID, [
    { x: -1494.99, z: 139.7, out: [-0.948, 0.319], floor: 7.99 },
    { x: -1409.52, z: 199.71, out: [0.948, -0.319], floor: 7.9 },
    { x: -1432.4, z: 131.79, out: [0.948, -0.319], floor: 3.84 },
  ]],
  [HANSEN_ID, [{ x: -1559.71, z: 130.18, out: [-0.497, -0.868], floor: 9.14 }]],
  [SEAMANS_CENTER_ID, [{ x: -70.87, z: 178, out: [0, 1], floor: -12.08 }]],
]);
