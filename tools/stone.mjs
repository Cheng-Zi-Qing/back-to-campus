import { patchIn, stoneFaults, stoneOf } from "./stoneFaults.mjs";
import { compareWalls, pairOf } from "./wallsBeside.mjs";

const measured = (pixels, size, wall, paving) => stoneOf(patchIn(pixels, size, wall), patchIn(pixels, size, paving));

await compareWalls({
  name: "stone",
  measurePhoto: (pixels, size, { photoBox, photoPaving }) => measured(pixels, size, photoBox, photoPaving),
  measureOurs: (pixels, size, { ourBox, ourPaving }) => measured(pixels, size, ourBox, ourPaving),
  heading: "ours (photo): yellow beside the paving, stains",
  lineOf: (wall) => `${pairOf(wall, "yellow")}  ${wall.isStained ? pairOf(wall, "stains") : "not judged   "}  ${wall.place}, ${wall.view}, ${wall.material}`,
  faultsOf: stoneFaults,
});
