import { Quaternion, Vector3 } from "three";

const METERS = 0.01;
const AXES = { X: new Vector3(1, 0, 0), Y: new Vector3(0, 1, 0), Z: new Vector3(0, 0, 1) };

export function readBvh(text) {
  const [skeleton, motion] = text.split("MOTION");
  const joints = [];
  const open = [];
  for (const line of skeleton.split("\n").map((raw) => raw.trim())) {
    const [word, ...rest] = line.split(/\s+/);
    if (word === "ROOT" || word === "JOINT" || word === "End") {
      const joint = { name: word === "End" ? `${joints[open.at(-1)].name}End` : rest[0], parent: open.at(-1), offset: new Vector3(), channels: [] };
      joints.push(joint);
      open.push(joints.length - 1);
    } else if (word === "OFFSET") joints[open.at(-1)].offset = new Vector3(...rest.map(Number)).multiplyScalar(METERS);
    else if (word === "CHANNELS") joints[open.at(-1)].channels = rest.slice(1);
    else if (word === "}") open.pop();
  }
  const [, second, ...rows] = motion.trim().split("\n").filter((line) => line.trim() !== "");
  return { joints, seconds: Number(second.split(":")[1]), rows: rows.map((row) => row.trim().split(/\s+/).map(Number)) };
}

export function placesIn({ joints }, row) {
  let next = 0;
  const placed = [];
  for (const { parent, offset, channels } of joints) {
    const [at, turn] = [offset.clone(), new Quaternion()];
    for (const channel of channels) {
      const value = row[next++];
      if (channel.endsWith("position")) at[channel[0].toLowerCase()] = value * METERS;
      else turn.multiply(new Quaternion().setFromAxisAngle(AXES[channel[0]], (value * Math.PI) / 180));
    }
    const above = placed[parent];
    placed.push(above === undefined ? { at, turn } : { at: at.applyQuaternion(above.turn).add(above.at), turn: above.turn.clone().multiply(turn) });
  }
  return Object.fromEntries(joints.map(({ name }, index) => [name, placed[index]]));
}
