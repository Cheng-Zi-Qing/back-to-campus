import { crownFaults, crownOf } from "./crownFaults.mjs";
import { patchIn } from "./stoneFaults.mjs";
import { compareWalls, pairOf } from "./wallsBeside.mjs";

await compareWalls({
  name: "crowns",
  things: "crowns",
  measurePhoto: (pixels, size, { photoBox }) => crownOf(patchIn(pixels, size, photoBox)),
  measureOurs: (pixels, size, { ourBox }) => crownOf(patchIn(pixels, size, ourBox)),
  heading: "ours (photo): light, greens within the crown, leaf from leaf, glare",
  lineOf: (crown) => `${["light", "greens", "apart", "glare"].map((key) => pairOf(crown, key)).join("  ")}  ${crown.place}, ${crown.view}, ${crown.light}`,
  faultsOf: crownFaults,
});
