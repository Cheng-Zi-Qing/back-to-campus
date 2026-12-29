import { readFileSync } from "node:fs";
import { besideStoneFaults, measureBesideStone } from "./brickBesideStone.mjs";
import { brickFaults, brickOf, closeFaults, faceOf, lightIn } from "./brickFaults.mjs";
import { pixelsIn } from "./pixelsIn.mjs";
import { compareWalls, pairOf } from "./wallsBeside.mjs";

const REAL_BRICK = { file: "public/textures/red_brick_03_color.jpg", pixels: 435 };

async function closeBy(page, walls, say) {
  const size = { width: REAL_BRICK.pixels, height: REAL_BRICK.pixels };
  const real = faceOf(lightIn(await pixelsIn(page, readFileSync(REAL_BRICK.file), size), size, [0, 0, 100, 100]));
  const seen = walls.map(({ place, pixels, size: wide, ourBox }) => ({ place, face: faceOf(lightIn(pixels, wide, ourBox)) }));
  say("from close by, ours (real brick): how uneven the face of a brick is");
  for (const { place, face } of seen) say(`  ${face.toFixed(3)} (${real.toFixed(3)})  ${place}`);
  return closeFaults(seen, real);
}

await compareWalls({
  name: "brick",
  measurePhoto: (pixels, size, { photoBox }) => brickOf(lightIn(pixels, size, photoBox)),
  measureOurs: (pixels, size, { photoBox, ourBox = photoBox }) => brickOf(lightIn(pixels, size, ourBox)),
  heading: "ours (photo): patchy, alike when moved, upright beside level joints",
  lineOf: (wall) => `${pairOf(wall, "uneven")}  ${pairOf(wall, "repeat")}  ${pairOf(wall, "joints")}  ${wall.place}, ${wall.view}`,
  faultsOf: brickFaults,
  stone: {
    measurePhoto: (pixels, size, { photoBox, photoStone }) => measureBesideStone(pixels, size, { wall: photoBox, stone: photoStone }),
    measureOurs: (pixels, size, { ourBox, ourStone }) => measureBesideStone(pixels, size, { wall: ourBox, stone: ourStone }),
    heading: "ours (photo), beside the stone of the same picture: red, light of the joints beside the bricks",
    lineOf: (wall) => `${pairOf(wall, "red")}  ${wall.areJointsSeen ? pairOf(wall, "joints") : "not judged   "}  ${wall.place}, ${wall.view}`,
    faultsOf: besideStoneFaults,
  },
  closeBy,
});
