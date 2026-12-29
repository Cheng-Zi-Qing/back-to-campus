import { shareAt } from "./daylightFaults.mjs";
import { blurred } from "./stoneFaults.mjs";
import { labOfLight } from "./surfaceFaults.mjs";

const SPRAY_BLUR = 5;
const FEWEST_CROWNS = 8;
const LEAF = { leastYellow: 1, mostRed: 6 };
const SPRAY = { leastYellow: 3, mostRed: 3 };
const GLARE = { leastLight: 40, leastYellow: 2, mostColor: 12 };
const MOST_GLARE = 0.01;
const spanOf = (values) => shareAt(values, 0.9) - shareAt(values, 0.1);
const isOf = (kind) => ({ red, yellow }) => yellow > kind.leastYellow && red < kind.mostRed;
const isGlare = ({ light, red, yellow }) => light > GLARE.leastLight && yellow > GLARE.leastYellow && Math.hypot(red, yellow) < GLARE.mostColor;
const greenOf = ({ red, yellow }) => (Math.atan2(yellow, red) * 180) / Math.PI;

export function crownOf(patch) {
  const spots = patch.colors.map(labOfLight).map(({ lightness, a, b }) => ({ light: lightness, red: a, yellow: b }));
  const soft = (key) => blurred(spots.map((spot) => spot[key]), { ...patch, blur: SPRAY_BLUR });
  const [light, red, yellow] = [soft("light"), soft("red"), soft("yellow")];
  const sprays = spots.map((_, index) => ({ light: light[index], red: red[index], yellow: yellow[index] }));
  const leaves = spots.map((spot, index) => ({ ...spot, apart: spot.light - light[index] })).filter(isOf(LEAF));
  if (leaves.length === 0) throw new Error("no leaves in this box");
  return {
    light: shareAt(leaves.map((leaf) => leaf.light), 0.5),
    greens: spanOf(sprays.filter(isOf(SPRAY)).map(greenOf)),
    apart: Math.sqrt(leaves.reduce((sum, leaf) => sum + leaf.apart ** 2, 0) / leaves.length),
    glare: spots.filter(isGlare).length / spots.length,
  };
}

const JUDGED = [
  { key: "light", low: "too dark in the sun", high: "too bright in the sun" },
  { key: "greens", low: "too much of one green", high: "greens too far apart" },
  { key: "apart", low: "leaves lie on flat sheets, too little light and dark from leaf to leaf", high: "too much light and dark from leaf to leaf" },
];

export function crownFaults(crowns) {
  const sunny = crowns.filter(({ light }) => light === "sunny");
  if (sunny.length < FEWEST_CROWNS) return [`only ${sunny.length} sunny crowns with photos, at least ${FEWEST_CROWNS} are needed`];
  return [
    ...JUDGED.flatMap(({ key, low, high }) => {
      const [least, most] = [0.25, 0.75].map((share) => shareAt(sunny.map(({ photo }) => photo[key]), share));
      const middle = shareAt(sunny.map(({ ours }) => ours[key]), 0.5);
      if (middle >= least && middle <= most) return [];
      return [`crowns: ${middle < least ? low : high}: ${middle.toFixed(1)}, photos ${least.toFixed(1)} to ${most.toFixed(1)}`];
    }),
    ...crowns.filter(({ photo, ours }) => ours.glare > photo.glare + MOST_GLARE).map(({ place, view, ours }) => `${place}, ${view}: ${(ours.glare * 100).toFixed(0)}% of the crown is pale glare without color`),
  ];
}
