import { openCampus } from "./physicsCampus.mjs";
import { followStretch } from "./physicsFaults.mjs";

const FAR_AWAY = 200;
const [schoolId, part, parts] = process.argv.slice(2);
if (!schoolId || !part || !parts) throw new Error("started by tools/physics.mjs: <school> <part> <parts>");
const { body, routes, describe, buildingAcross, close } = await openCampus(schoolId);
const mine = routes().outdoors.filter((_, index) => index % Number(parts) === Number(part));
let steps = 0;
let spent = 0;
const counted = {
  place: body.place,
  step: (input) => {
    const began = performance.now();
    const here = body.step(input);
    spent += performance.now() - began;
    steps += 1;
    return here;
  },
};
const stuck = mine.flatMap((stretch) => {
  body.place({ x: stretch.from[0] + FAR_AWAY, z: stretch.from[1] });
  const spot = followStretch(counted, stretch);
  return spot === undefined ? [] : [{ ...spot, to: stretch.to, beside: describe(spot), through: buildingAcross(spot, stretch.to) }];
});
await close();
process.send?.({ stuck, steps, spent });
