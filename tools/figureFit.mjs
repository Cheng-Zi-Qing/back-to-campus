import { readFileSync } from "node:fs";
import { Color, Vector3 } from "three";
import { startLoader } from "./craftedParts.mjs";

const which = process.argv[2] ?? "present";
if (!["present", "human"].includes(which)) throw new Error("usage: pnpm figure:fit [present|human]");
const LIMITS = { jointOffCentre: 0.02, wornOffCentre: 0.01, cutsThrough: 0.02, armAwayMostly: 13, armAwayAtMost: 19 };
const PARTS = ["cap", "shades", "hair", "lips", "stripe", "shirt", "print", "shorts", "side", "rib", "sock", "shoe", "sole", "skin"];
const LIMBS = [["Arm", "Forearm"], ["Forearm", "Hand"], ["Thigh", "Shin"], ["Shin", "Foot"]];
const STATIONS = [0.15, 0.3, 0.5, 0.7, 0.85];
const WIDEST_LIMB = 0.16;
const DIRECTIONS = 24;
const WALKS = [1.25, 1.9];
const MOMENTS = 8;

const loader = await startLoader();
const load = (name) => loader.ssrLoadModule(`/src/figure/${name}.ts`);
const [{ createBody }, { placesOf, SIDES, signOf }, { poseStanding }, { createRecordedWalk }] = [await load("body"), await load("skeleton"), await load("poses"), await load("recordedWalk")];
const clothes = Object.fromEntries(PARTS.map((part, index) => [part, new Color().setHSL(index / PARTS.length, 1, 0.5).getHex()]));
const flesh = which === "human" ? JSON.parse(readFileSync("src/figure/bodies/man.json", "utf8")) : undefined;
const body = createBody(clothes, { flesh });
await loader.close();

const { geometry } = body.mesh;
const [rest, color, faces] = [geometry.getAttribute("position"), geometry.getAttribute("color"), Array.from(geometry.getIndex().array)];
const hue = (value) => new Color(value).getHSL({ h: 0, s: 0, l: 0 }).h;
const partOf = Array.from({ length: rest.count }, (_, index) => {
  const own = new Color(color.getX(index), color.getY(index), color.getZ(index)).getHSL({ h: 0, s: 0, l: 0 }).h;
  const away = (part) => Math.min(Math.abs(own - hue(clothes[part])), 1 - Math.abs(own - hue(clothes[part])));
  return PARTS.reduce((best, part) => (away(part) < away(best) ? part : best));
});
const boneOf = Array.from({ length: rest.count }, (_, index) => {
  const [indices, shares] = [geometry.getAttribute("skinIndex"), geometry.getAttribute("skinWeight")];
  const four = [0, 1, 2, 3].map((slot) => [indices.getComponent(index, slot), shares.getComponent(index, slot)]);
  return body.mesh.skeleton.bones[four.reduce((most, one) => (one[1] > most[1] ? one : most))[0]].name;
});
const FAMILY = { skin: ["skin"], sock: ["sock", "side", "stripe"], shorts: ["shorts", "side"], sleeve: ["shirt", "stripe", "sock"] };

function sliced(places, { at, way, family, bones }) {
  const across = new Vector3(0, 0, 1).cross(way).normalize();
  const other = way.clone().cross(across);
  const spots = [];
  for (let face = 0; face < faces.length; face += 3) {
    const corners = [faces[face], faces[face + 1], faces[face + 2]];
    if (!corners.every((corner) => FAMILY[family].includes(partOf[corner]) && bones.includes(boneOf[corner]))) continue;
    const heights = corners.map((corner) => places[corner].clone().sub(at).dot(way));
    for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
      if (heights[from] < 0 === heights[to] < 0) continue;
      const spot = places[corners[from]].clone().lerp(places[corners[to]], heights[from] / (heights[from] - heights[to])).sub(at);
      if (spot.length() < WIDEST_LIMB) spots.push([spot.dot(across), spot.dot(other)]);
    }
  }
  return spots;
}
const middleOf = (spots) => [0, 1].map((axis) => { const values = spots.map((spot) => spot[axis]); return (Math.min(...values) + Math.max(...values)) / 2; });
const outerIn = (spots, [x, y]) => Array.from({ length: DIRECTIONS }, (_, step) => {
  const near = spots.filter((spot) => Math.floor((Math.atan2(spot[1] - y, spot[0] - x) / (Math.PI * 2) + 1) * DIRECTIONS) % DIRECTIONS === step);
  return near.length === 0 ? undefined : Math.max(...near.map((spot) => Math.hypot(spot[0] - x, spot[1] - y)));
});

const still = { seconds: 3, groundUnder: { left: 0, right: 0 } };
const poses = [["standing", poseStanding(still)], ...WALKS.flatMap((speed) => {
  const walk = createRecordedWalk();
  return Array.from({ length: MOMENTS }, (_, moment) => [`walking ${speed} m/s, moment ${moment + 1}`, walk({ moved: 1.34 / MOMENTS, speed, groundUnder: still.groundUnder })]);
})];
const worst = new Map();
const armsAway = [];
const note = (rule, value, where) => { if (!Number.isFinite(value) || value > (worst.get(rule)?.value ?? -Infinity)) worst.set(rule, { value, where }); };
for (const [name, pose] of poses) {
  body.take(pose);
  body.mesh.updateMatrixWorld(true);
  body.mesh.skeleton.update();
  const places = Array.from({ length: rest.count }, (_, index) => body.mesh.applyBoneTransform(index, new Vector3().fromBufferAttribute(rest, index)));
  const joints = placesOf(pose);
  for (const side of SIDES) {
    for (const [from, to] of LIMBS) {
      const [start, end] = [joints[`${side}${from}`], joints[`${side}${to}`]];
      const way = end.clone().sub(start).normalize();
      const bones = [`${side}${from}`, `${side}${to}`];
      for (const share of STATIONS) {
        const at = start.clone().lerp(end, share);
        const where = `${side} ${from.toLowerCase()} at ${share}, ${name}`;
        const skin = sliced(places, { at, way, family: "skin", bones });
        if (skin.length > 12) note("joint line off the middle of the limb (m)", Math.hypot(...middleOf(skin)), where);
        const worn = from === "Shin" ? "sock" : from === "Arm" ? "sleeve" : from === "Thigh" ? "shorts" : undefined;
        if (worn === undefined) continue;
        const cloth = sliced(places, { at, way, family: worn, bones });
        if (cloth.length <= 12) continue;
        if (skin.length <= 12) continue;
        const middle = middleOf(skin);
        const [inner, outer] = [outerIn(skin, middle), outerIn(cloth, middle)];
        const both = inner.map((value, step) => [value, outer[step]]).filter(([one, two]) => one !== undefined && two !== undefined);
        note(`skin through the ${worn} (share of the way round)`, both.filter(([one, two]) => one > two + 0.001).length / Math.max(1, both.length), where);
      }
    }
    const legTop = joints[`${side}Shin`].clone().lerp(joints[`${side}Foot`], 0.42);
    const legWay = joints[`${side}Foot`].clone().sub(joints[`${side}Shin`]).normalize();
    const [skin, sock] = [0.42, 0.52].map((share, index) => sliced(places, { at: joints[`${side}Shin`].clone().lerp(joints[`${side}Foot`], share), way: legWay, family: index === 0 ? "skin" : "sock", bones: [`${side}Shin`, `${side}Foot`] }));
    const [one, two] = [middleOf(skin), middleOf(sock)];
    note("calf beside its sock (m)", Math.hypot(one[0] - two[0], one[1] - two[1]), `${side} leg, ${name}, ${legTop.y.toFixed(2)} m up`);
    const upper = joints[`${side}Forearm`].clone().sub(joints[`${side}Arm`]);
    const away = (Math.atan2(upper.x * signOf(side), -upper.y) * 180) / Math.PI;
    armsAway.push(away);
    note("upper arm away from the body at most (degrees)", away, `${side}, ${name}`);
  }
}
note("upper arm away from the body mostly (degrees)", armsAway.toSorted((one, other) => one - other)[Math.floor(armsAway.length / 2)], "middle of all poses");
const limitOf = (rule) => (rule.startsWith("joint") ? LIMITS.jointOffCentre : rule.startsWith("skin") ? LIMITS.cutsThrough : rule.includes("mostly") ? LIMITS.armAwayMostly : rule.startsWith("upper") ? LIMITS.armAwayAtMost : LIMITS.wornOffCentre);
let isGood = true;
for (const [rule, { value, where }] of worst) {
  const passes = value <= limitOf(rule);
  isGood &&= passes;
  process.stdout.write(`${passes ? "ok  " : "FAIL"} ${rule}: ${value.toFixed(3)}, at most ${limitOf(rule)} (${where})\n`);
}
process.stdout.write(isGood ? "PASSED\n" : "NOT PASSED\n");
process.exitCode = isGood ? 0 : 1;
