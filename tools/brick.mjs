import { brickFaults, brickOf, lightIn } from "./brickFaults.mjs";
import { compareWalls, pairOf } from "./wallsBeside.mjs";

await compareWalls({
  name: "brick",
  measurePhoto: (pixels, size, { photoBox }) => brickOf(lightIn(pixels, size, photoBox)),
  measureOurs: (pixels, size, { photoBox, ourBox = photoBox }) => brickOf(lightIn(pixels, size, ourBox)),
  heading: "ours (photo): patchy, alike when moved, upright beside level joints",
  lineOf: (wall) => `${pairOf(wall, "uneven")}  ${pairOf(wall, "repeat")}  ${pairOf(wall, "joints")}  ${wall.place}, ${wall.view}`,
  faultsOf: brickFaults,
});
