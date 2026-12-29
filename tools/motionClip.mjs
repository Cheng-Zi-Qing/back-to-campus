import { readFileSync, writeFileSync } from "node:fs";
import { Matrix4, Quaternion, Vector3 } from "three";
import { placesIn, readBvh } from "./bvh.mjs";
import { startLoader } from "./craftedParts.mjs";

const [source, output] = process.argv.slice(2);
if (output === undefined) throw new Error("usage: pnpm motion:clip <recording.bvh> <clip.json>");
const CREDIT = { from: "Open Motion Project by ACCAD/The Ohio State University", at: "https://accad.osu.edu/research/motion-lab/system-data", license: "CC BY 3.0", changed: "one walk carried over to this figure, feet held to the ground, ends joined" };
const PER_SECOND = 30;
const LEAST_STRIDES = 3;
const JOINED_OVER = 9;
const STEP_FALLS = 0.045;
const GOES_WITH_GROUND = { least: 0.6, most: 1.5 };
const STILL_TOE = 0.015;
const STRAIGHT = 0.996;
const TIGHTEST = 0.12;
const ROUNDING = 4000;
const LEANS = { hips: -0.02, chest: -0.045, head: -0.01 };
const SOFTENED = 1.6;

const server = await startLoader();
const { ASIDE, FOOT, JOINT, LEG } = await server.ssrLoadModule("/src/figure/skeleton.ts");
await server.close();

const recording = readBvh(readFileSync(source, "utf8"));
const every = Math.max(1, Math.round(1 / PER_SECOND / recording.seconds));
const seconds = every * recording.seconds;
const raw = recording.rows.filter((_, index) => index % every === 0).map((row) => placesIn(recording, row));
const count = raw.length;
const turnBy = (x, y = 0, z = 0) => new Quaternion().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), y)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), x)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), z));

const first = raw[0].Hips.at;
const last = raw.at(-1).Hips.at;
const ahead = last.clone().sub(first).setY(0).normalize();
const right = ahead.clone().cross(new Vector3(0, 1, 0));
const facing = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, new Vector3(0, 1, 0), ahead.clone().negate()));
const upright = facing.clone().invert();
const scale = (LEG.thigh + LEG.shin) / (raw[0].LeftUpLeg.at.distanceTo(raw[0].LeftLeg.at) + raw[0].LeftLeg.at.distanceTo(raw[0].LeftFoot.at));
const local = (at) => at.clone().sub(first).applyQuaternion(upright).multiplyScalar(scale);
const slopeOfFloor = (() => {
  const lowest = ["Left", "Right"].flatMap((side) => raw.map((frame, index) => ({ index, side, y: frame[`${side}ToeBase`].at.y * scale }))).filter(({ index, side, y }) => index > 0 && index < count - 1 && y <= raw[index - 1][`${side}ToeBase`].at.y * scale && raw[index + 1][`${side}ToeBase`].at.distanceTo(raw[index - 1][`${side}ToeBase`].at) < STILL_TOE);
  const [middle, mean] = [lowest.reduce((sum, { index }) => sum + index, 0) / lowest.length, lowest.reduce((sum, { y }) => sum + y, 0) / lowest.length];
  const slope = lowest.reduce((sum, { index, y }) => sum + (index - middle) * (y - mean), 0) / lowest.reduce((sum, { index }) => sum + (index - middle) ** 2, 0);
  return { middle, slope };
})();
const height = (at, index) => at.y * scale - slopeOfFloor.slope * (index - slopeOfFloor.middle);

function lineThrough(values) {
  const middle = (count - 1) / 2;
  const mean = values.reduce((sum, value) => sum + value, 0) / count;
  const slope = values.reduce((sum, value, index) => sum + (value - mean) * (index - middle), 0) / values.reduce((sum, _, index) => sum + (index - middle) ** 2, 0);
  return { slope, at: (index) => mean + slope * (index - middle) };
}
const alongPath = raw.map(({ Hips }) => local(Hips.at));
const forward = lineThrough(alongPath.map(({ z }) => z));
const aside = lineThrough(alongPath.map(({ x }) => x));
const pace = -forward.slope;
const bodyAt = (index) => new Vector3(aside.at(index), 0, forward.at(index));

const soften = (values, width = SOFTENED) => values.map((_, index) => {
  const near = values.map((value, other) => ({ value, weight: Math.exp(-(((other - index) / width) ** 2)) })).filter(({ weight }) => weight > 0.001);
  return near.reduce((sum, { value, weight }) => sum + value * weight, 0) / near.reduce((sum, { weight }) => sum + weight, 0);
});

function around(bone, lean) {
  const turns = raw.map((frame) => upright.clone().multiply(frame[bone].turn));
  const same = turns.map((turn) => (turn.dot(turns[0]) < 0 ? new Quaternion(-turn.x, -turn.y, -turn.z, -turn.w) : turn));
  const mean = same.reduce((sum, { x, y, z, w }) => [sum[0] + x, sum[1] + y, sum[2] + z, sum[3] + w], [0, 0, 0, 0]);
  const middle = new Quaternion(...mean).normalize().invert();
  return same.map((turn) => turn.clone().multiply(middle).multiply(turnBy(lean)));
}

const [hipsTurn, chestTurn, headTurn] = [around("Hips", LEANS.hips), around("Spine1", LEANS.chest), around("Head", LEANS.head)];

function armsAt(index, side) {
  const frame = raw[index];
  const way = (from, to) => frame[`${side}${to}`].at.clone().sub(frame[`${side}${from}`].at).normalize().applyQuaternion(upright);
  const [upper, lower, palm] = [way("Arm", "ForeArm"), way("ForeArm", "Hand"), way("Hand", "HandEnd")];
  const bend = upper.angleTo(lower);
  const rest = new Vector3(1, 0, 0).applyQuaternion(chestTurn[index]);
  const hinge = upper.clone().cross(lower).normalize().multiplyScalar(Math.min(1, bend / 0.35)).addScaledVector(rest, 0.6).normalize();
  const up = upper.clone().negate();
  const across = hinge.addScaledVector(up, -hinge.dot(up)).normalize();
  const arm = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, up, across.clone().cross(up)));
  const forearm = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), lower.clone().applyQuaternion(arm.clone().invert()));
  const handWay = palm.applyQuaternion(arm.clone().multiply(forearm).invert());
  const hand = new Quaternion().slerp(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), handWay), 0.6);
  return [chestTurn[index].clone().invert().multiply(arm), forearm, hand];
}

function footOf(side) {
  const pitchOf = (from, to) => raw.map((frame) => {
    const way = frame[`${side}${to}`].at.clone().sub(frame[`${side}${from}`].at).applyQuaternion(upright);
    return { pitch: Math.atan2(way.y, Math.hypot(way.x, way.z)), yaw: Math.atan2(-way.x, -way.z) };
  });
  const [soles, tips] = [pitchOf("Foot", "ToeBase"), pitchOf("ToeBase", "ToeBaseEnd")];
  const heights = raw.map((frame, index) => height(frame[`${side}Foot`].at, index));
  const stands = heights.map((_, index) => {
    const [before, after] = [raw[Math.max(0, index - 1)], raw[Math.min(count - 1, index + 1)]];
    const moved = after[`${side}Foot`].at.distanceTo(before[`${side}Foot`].at) + after[`${side}ToeBase`].at.distanceTo(before[`${side}ToeBase`].at);
    return moved / 4 < STEP_FALLS * 0.35;
  });
  const middleOf = (values) => values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)];
  const standing = heights.map((_, index) => index).filter((index) => stands[index]);
  const [flat, flatTip, floor] = [middleOf(standing.map((index) => soles[index].pitch)), middleOf(standing.map((index) => tips[index].pitch)), middleOf(standing.map((index) => heights[index]))];
  const pitch = soften(soles.map((sole) => sole.pitch - flat));
  const toes = soften(tips.map((tip, index) => Math.min(1.1, Math.max(0, tip.pitch - flatTip - pitch[index]))));
  const yaw = middleOf(standing.map((index) => soles[index].yaw));
  const ankles = raw.map((frame, index) => local(frame[`${side}Foot`].at).sub(bodyAt(index)).setY(heights[index] - floor + JOINT.ankle));
  const turns = pitch.map((angle) => turnBy(0, yaw).multiply(turnBy(angle)));
  const spotOf = (index, z) => new Vector3(0, -JOINT.ankle, z).applyQuaternion(turns[index]).add(ankles[index]);
  const touching = ankles.map((_, index) => {
    const [heel, ball] = [spotOf(index, FOOT.heel), spotOf(index, -FOOT.ball)];
    return { low: Math.min(heel.y, ball.y), spot: heel.y < ball.y ? heel.z - FOOT.heel * Math.cos(yaw) : ball.z + FOOT.ball * Math.cos(yaw) };
  });
  const isDown = touching.map((_, index) => {
    const [before, after] = [Math.max(0, index - 1), Math.min(count - 1, index + 1)];
    const goes = (touching[after].spot - touching[before].spot) / (after - before) / pace;
    return goes > GOES_WITH_GROUND.least && goes < GOES_WITH_GROUND.most;
  });
  const runs = [];
  isDown.forEach((down, index) => {
    if (!down) return;
    const run = runs.at(-1);
    if (run !== undefined && index - run.to <= 2) run.to = index;
    else runs.push({ from: index, to: index });
  });
  const steps = runs.filter(({ from, to }) => to - from > 9 && standing.some((index) => index >= from && index <= to));
  const moved = Array.from({ length: count }, () => undefined);
  for (const { from, to } of steps) {
    const middle = Array.from({ length: to - from + 1 }, (_, step) => touching[from + step].spot - pace * step);
    const start = middleOf(middle);
    for (let index = from; index <= to; index++) moved[index] = { z: start + pace * (index - from) - touching[index].spot, y: -touching[index].low };
  }
  const known = moved.map((shift, index) => ({ shift, index })).filter(({ shift }) => shift !== undefined);
  const shiftAt = (index) => {
    if (moved[index] !== undefined) return moved[index];
    const [before, after] = [known.findLast((one) => one.index < index), known.find((one) => one.index > index)];
    if (before === undefined || after === undefined) return (before ?? after).shift;
    const share = (index - before.index) / (after.index - before.index);
    const eased = share * share * (3 - 2 * share);
    return { z: before.shift.z + (after.shift.z - before.shift.z) * eased, y: before.shift.y + (after.shift.y - before.shift.y) * eased };
  };
  return { steps, at: ankles.map((ankle, index) => { const { y, z } = shiftAt(index); return new Vector3(ankle.x, ankle.y + y, ankle.z + z); }), turns, toes, drift: Math.max(...known.map(({ shift }) => Math.abs(shift.z))) };
}

const feet = { left: footOf("Left"), right: footOf("Right") };
const floorOfBody = JOINT.ankle - raw.map((frame, index) => Math.min(height(frame.LeftFoot.at, index), height(frame.RightFoot.at, index))).toSorted((one, other) => one - other)[Math.floor(count / 2)];
const hips = raw.map((frame, index) => {
  const middle = frame.LeftUpLeg.at.clone().add(frame.RightUpLeg.at).multiplyScalar(0.5);
  return local(middle).sub(bodyAt(index)).setY(height(middle, index) + floorOfBody);
});
const slack = hips.flatMap((hip, index) => ["left", "right"].filter((side) => feet[side].steps.some(({ from, to }) => index >= from && index <= to)).map((side) => {
  const joint = new Vector3(side === "left" ? -ASIDE.hip : ASIDE.hip, 0, 0).applyQuaternion(hipsTurn[index]).add(hip);
  const ankle = feet[side].at[index];
  return ankle.y + Math.sqrt(Math.max(0, (LEG.thigh + LEG.shin) ** 2 * STRAIGHT - (joint.x - ankle.x) ** 2 - (joint.z - ankle.z) ** 2)) - joint.y;
})).toSorted((one, other) => one - other);
const raised = slack[Math.floor(slack.length * TIGHTEST)];
for (const hip of hips) hip.y += raised;
const levelled = hips.reduce((sum, { z }) => sum + z, 0) / count;
const shiftedAside = hips.reduce((sum, { x }) => sum + x, 0) / count;

const numbersOf = (index) => {
  const spineTurn = hipsTurn[index].clone().invert().multiply(chestTurn[index]);
  const spine = new Quaternion().slerp(spineTurn, 0.5);
  const chest = spine.clone().invert().multiply(spineTurn);
  const neckTurn = chestTurn[index].clone().invert().multiply(headTurn[index]);
  const neck = new Quaternion().slerp(neckTurn, 0.45);
  const head = neck.clone().invert().multiply(neckTurn);
  const quads = [hipsTurn[index], spine, chest, neck, head, ...armsAt(index, "Left"), ...armsAt(index, "Right"), feet.left.turns[index], feet.right.turns[index]].map((turn) => (turn.w < 0 ? new Quaternion(-turn.x, -turn.y, -turn.z, -turn.w) : turn));
  const places = [hips[index].clone().sub(new Vector3(shiftedAside, 0, levelled)), ...["left", "right"].map((side) => feet[side].at[index].clone().sub(new Vector3(shiftedAside, 0, levelled)))];
  return [...places.flatMap(({ x, y, z }) => [x, y, z]), feet.left.toes[index], feet.right.toes[index], ...quads.flatMap(({ x, y, z, w }) => [x, y, z, w])];
};
const frames = raw.map((_, index) => numbersOf(index));
const falls = feet.right.steps.map(({ from }) => from).filter((from) => from > 2);
const apart = (one, other) => Math.sqrt(frames[one].reduce((sum, value, slot) => sum + (value - frames[other][slot]) ** 2, 0));
const joins = falls.flatMap((from, index) => falls.slice(index + LEAST_STRIDES).flatMap((to, more) => [-2, -1, 0, 1, 2].map((late) => ({ from, to: to + late, strides: LEAST_STRIDES + more })))).filter(({ from, to }) => to + 1 < count && from >= JOINED_OVER);
if (joins.length === 0) throw new Error(`only ${falls.length} steps found, at least ${LEAST_STRIDES + 1} are needed`);
const most = Math.max(...joins.map(({ strides }) => strides));
const best = joins.filter(({ strides }) => strides === most).reduce((nearest, join) => (apart(join.from, join.to) < apart(nearest.from, nearest.to) ? join : nearest));
const long = best.to - best.from;
const looped = Array.from({ length: long }, (_, index) => {
  const left = long - index;
  const share = left > JOINED_OVER ? 0 : 1 - left / (JOINED_OVER + 1);
  const eased = share * share * (3 - 2 * share);
  return frames[best.from + index].map((value, slot) => value + (frames[Math.max(0, best.from - left)][slot] - value) * eased);
});
const metersOf = pace * long;
writeFileSync(output, `${JSON.stringify({ credit: CREDIT, strides: best.strides, meters: Number(metersOf.toFixed(4)), seconds: Number((long * seconds).toFixed(4)), rounding: ROUNDING, frames: looped.map((frame) => frame.map((value) => Math.round(value * ROUNDING))) })}\n`);
process.stdout.write(`floor sloped by ${(slopeOfFloor.slope * count * 100).toFixed(1)} cm; steps ${["left", "right"].map((side) => feet[side].steps.map(({ from, to }) => `${from}-${to}`).join(" ")).join(" / ")}\n`);
process.stdout.write(`${best.strides} strides of ${(metersOf / best.strides).toFixed(2)} m in ${(long * seconds).toFixed(2)} s, ${(pace / seconds).toFixed(2)} m/s; ends ${apart(best.from, best.to).toFixed(2)} apart; feet moved by at most ${(Math.max(feet.left.drift, feet.right.drift) * 100).toFixed(1)} cm; hips raised by ${(raised * 100).toFixed(1)} cm, ${Math.min(...hips.map(({ y }) => y)).toFixed(3)} to ${Math.max(...hips.map(({ y }) => y)).toFixed(3)} m, hip joints ${(ASIDE.hip * 2).toFixed(2)} m apart\n`);
