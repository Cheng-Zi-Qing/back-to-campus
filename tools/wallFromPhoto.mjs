const RADIANS = Math.PI / 180;
const LEAST_CROSSING = 1e-6;

export function rayAt({ heading, pitch, fov, size: [width, height] }, [column, row]) {
  const focal = height / 2 / Math.tan((fov * RADIANS) / 2);
  const [turn, tilt] = [heading * RADIANS, pitch * RADIANS];
  const [aside, above] = [column - width / 2, height / 2 - row];
  const ahead = focal * Math.cos(tilt) - above * Math.sin(tilt);
  return { x: ahead * Math.sin(turn) + aside * Math.cos(turn), y: focal * Math.sin(tilt) + above * Math.cos(tilt), z: aside * Math.sin(turn) - ahead * Math.cos(turn) };
}

const cross = (first, second) => first.x * second.z - first.z * second.x;

function crossing(value, name) {
  if (Math.abs(value) < LEAST_CROSSING) throw new Error(`${name}: the lines never meet, check the wall ends and the heading`);
  return value;
}

export function standOf(view, { ends: [left, right], pixels, known }) {
  const [toLeft, toRight] = pixels.map((pixel) => rayAt(view, pixel));
  const wall = { x: right.x - left.x, z: right.z - left.z };
  const reach = cross(wall, toRight) / crossing(cross(toLeft, toRight), "the two wall ends");
  if (reach >= 0) throw new Error("the wall would stand behind the camera: give the end that is on the left of the picture first");
  const spot = { x: left.x + toLeft.x * reach, z: left.z + toLeft.z * reach };
  const level = pointOnWall(view, { ends: [left, right], eye: { ...spot, y: 0 } }, known.pixel).height;
  return { ...spot, y: known.height - level };
}

export function pointOnWall(view, { ends: [left, right], eye }, pixel) {
  const ray = rayAt(view, pixel);
  const wall = { x: right.x - left.x, z: right.z - left.z };
  const toLeft = { x: left.x - eye.x, z: left.z - eye.z };
  const share = crossing(cross(ray, wall), "this pixel");
  const reach = cross(toLeft, wall) / share;
  return { along: (cross(toLeft, ray) / share) * Math.hypot(wall.x, wall.z), height: eye.y + ray.y * reach, isInFront: reach > 0 };
}

export function standFromColumn(view, { ends: [left, right], along, top, bottom }) {
  const [high, low] = [top, bottom].map(({ pixel }) => rayAt(view, pixel));
  const steep = ({ x, y, z }) => y / Math.hypot(x, z);
  const distance = (top.height - bottom.height) / crossing(steep(high) - steep(low), "the two heights");
  const length = Math.hypot(right.x - left.x, right.z - left.z);
  const reach = distance / Math.hypot(high.x, high.z);
  return { x: left.x + ((right.x - left.x) * along) / length - high.x * reach, y: top.height - high.y * reach, z: left.z + ((right.z - left.z) * along) / length - high.z * reach };
}

const CAR_CAMERA = { least: 1.9, most: 3.2 };

export function cameraFault({ y }, road) {
  const above = y - road;
  return above >= CAR_CAMERA.least && above <= CAR_CAMERA.most ? undefined : `the camera comes out ${above.toFixed(1)} m above the road, a Street View car carries it ${CAR_CAMERA.least} to ${CAR_CAMERA.most} m high: check the wall ends and the known height against pnpm scan:slice before using these numbers`;
}
