const LUMINANCE = [0.2126, 0.7152, 0.0722];
const COURSE_BLUR = 1.5;
const PATCH_BLUR = 6;
const REPEAT_BLUR = 10;
const NEAREST_REPEAT = 12;
const LEAST_OVERLAP = 0.4;
const MOST_REPEAT = 0.75;
const MOST_UNEVEN = 1.8;
const LEAST_JOINTS = 0.7;
const FEWEST_WALLS = 8;
const FACE_WINDOW = 8;
const FLATTER_BY = 1.8;

const toLinear = Float64Array.from({ length: 256 }, (_, byte) => (byte / 255 <= 0.04045 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4));
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (values) => {
  const middle = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
};

export function lightIn(pixels, size, [left, top, right, bottom]) {
  const [fromX, toX] = [left, right].map((share) => Math.floor((share * size.width) / 100));
  const [fromY, toY] = [top, bottom].map((share) => Math.floor((share * size.height) / 100));
  const [width, height] = [toX - fromX, toY - fromY];
  const light = Float64Array.from({ length: width * height }, (_, index) => {
    const pixel = ((fromY + Math.floor(index / width)) * size.width + fromX + (index % width)) * 4;
    return LUMINANCE.reduce((sum, share, channel) => sum + share * toLinear[pixels[pixel + channel]], 0);
  });
  return { light, width, height };
}

function blurred({ light, width, height }, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, index) => Math.exp(-((index - reach) ** 2) / (2 * sigma * sigma)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const pass = (source, isAcross) => source.map((_, index) => {
    const [x, y] = [index % width, Math.floor(index / width)];
    return weights.reduce((sum, weight, step) => {
      const near = step - reach;
      const at = isAcross ? y * width + Math.min(width - 1, Math.max(0, x + near)) : Math.min(height - 1, Math.max(0, y + near)) * width + x;
      return sum + weight * source[at];
    }, 0) / total;
  });
  return pass(pass(light, true), false);
}

function likeness(values, { width, height }, across, down) {
  let [product, here, there] = [0, 0, 0];
  for (let y = 0; y < height - down; y++) {
    for (let x = Math.max(0, -across); x < Math.min(width, width - across); x++) {
      const [one, other] = [values[y * width + x], values[(y + down) * width + x + across]];
      product += one * other;
      here += one * one;
      there += other * other;
    }
  }
  return product / Math.sqrt(here * there || 1);
}

function strongestRepeat(patch) {
  const { width, height } = patch;
  const [fine, slow] = [blurred(patch, COURSE_BLUR), blurred(patch, REPEAT_BLUR)];
  const values = fine.map((value, index) => value - slow[index]);
  let strongest = 0;
  for (let down = 0; down < height; down++) {
    for (let across = 1 - width; across < width; across++) {
      const overlap = ((width - Math.abs(across)) * (height - down)) / (width * height);
      if (overlap < LEAST_OVERLAP || across ** 2 + down ** 2 < NEAREST_REPEAT ** 2) continue;
      strongest = Math.max(strongest, likeness(values, patch, across, down));
    }
  }
  return strongest;
}

function jointsOf({ light, width, height }) {
  const steps = (isWanted, offset) => Array.from(light.keys()).filter(isWanted).map((index) => light[index + offset] - light[index]);
  return spread(steps((index) => index % width < width - 1, 1)) / (spread(steps((index) => index < width * (height - 1), width)) || 1);
}

export function brickOf(patch) {
  const [fine, slow] = [blurred(patch, COURSE_BLUR), blurred(patch, PATCH_BLUR)];
  return { uneven: spread(fine.map((value, index) => value - slow[index])) / mean(patch.light), repeat: strongestRepeat(patch), joints: jointsOf(patch) };
}

export function brickFaults(walls) {
  if (walls.length < FEWEST_WALLS) return [`only ${walls.length} walls with photos, at least ${FEWEST_WALLS} are needed`];
  return walls.flatMap(({ place, view, photo, ours }) => [
    ...(ours.repeat > MOST_REPEAT ? [`the pattern repeats, ${ours.repeat.toFixed(2)} alike, at most ${MOST_REPEAT}`] : []),
    ...(ours.uneven > photo.uneven * MOST_UNEVEN ? [`too patchy, ${(ours.uneven / photo.uneven).toFixed(1)} times the photo, at most ${MOST_UNEVEN}`] : []),
    ...(ours.uneven < photo.uneven / MOST_UNEVEN ? [`too even, ${(ours.uneven / photo.uneven).toFixed(2)} times the photo`] : []),
    ...(ours.joints < photo.joints * LEAST_JOINTS ? [`upright joints cannot be seen, ${(ours.joints / photo.joints).toFixed(2)} times the photo, at least ${LEAST_JOINTS}`] : []),
  ].map((fault) => `${place}, ${view}: ${fault}`));
}

export function faceOf({ light, width, height }) {
  const corners = Array.from({ length: Math.floor(height / FACE_WINDOW) * Math.floor(width / FACE_WINDOW) }, (_, index) => {
    const across = Math.floor(width / FACE_WINDOW);
    return (Math.floor(index / across) * width + (index % across)) * FACE_WINDOW;
  });
  const uneven = corners.map((corner) => {
    const seen = Array.from({ length: FACE_WINDOW ** 2 }, (_, index) => light[corner + Math.floor(index / FACE_WINDOW) * width + (index % FACE_WINDOW)]);
    return spread(seen) / mean(seen);
  });
  return uneven.sort((one, other) => one - other)[Math.floor(uneven.length / 4)];
}

export const closeFaults = (walls, real) => walls.flatMap(({ place, face }) => {
  const share = face / real;
  if (share >= 1 / FLATTER_BY && share <= FLATTER_BY) return [];
  return [`${place}, from close by: the face of a brick is too ${share < 1 ? "flat" : "rough"}, ${share.toFixed(2)} times real brick`];
});
