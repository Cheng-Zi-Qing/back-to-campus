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
