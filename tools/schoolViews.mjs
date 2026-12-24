const LOOK_UP = 0.6;

const poseOf = ({ x, z, heading, pitch }) => [x, z, heading, pitch].join(",");

export function schoolViews([first, second]) {
  if (first === undefined) throw new Error("this school has no place to stand yet: give views as name=x,z,heading,pitch");
  return [
    { name: first.id, pose: poseOf(first) },
    { name: `${first.id}-behind`, pose: poseOf({ ...first, heading: first.heading + Math.PI }) },
    { name: `${first.id}-up`, pose: poseOf({ ...first, pitch: LOOK_UP }) },
    ...(second === undefined ? [] : [{ name: second.id, pose: poseOf(second) }]),
  ];
}

export function viewOf(spot) {
  const [name, pose = "", flyMs = "0"] = spot.split("=");
  const numbers = pose.split(",").map((part) => Number(part || "none"));
  if (numbers.length !== 4 || !numbers.every(Number.isFinite) || !Number.isFinite(Number(flyMs))) throw new Error(`cannot read the view ${spot}: write name=x,z,heading,pitch or name=x,z,heading,pitch=<milliseconds to fly up>`);
  return { name, pose, flyMs: Number(flyMs) };
}

export function halvesOf(views) {
  const middle = Math.ceil(views.length / 2);
  return [views.slice(0, middle), views.slice(middle)].filter((half) => half.length > 0);
}
