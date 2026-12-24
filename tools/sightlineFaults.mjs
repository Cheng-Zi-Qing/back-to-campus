export const NEAR_ENOUGH_METERS = 0.35;
const MONTH = /^\d{4}-\d{2}$/;

const focalOf = ({ fov, size }) => size[1] / 2 / Math.tan((fov * Math.PI) / 360);

export function sightlineFaults(view, seen) {
  const focal = focalOf(view.sight);
  return view.lines.flatMap(({ edges }, index) => edges.flatMap(({ pixel, what }) => {
    const nearest = seen[index].map(({ at, distance }) => ({ at, meters: (Math.abs(at - pixel) * distance) / focal })).sort((one, other) => one.meters - other.meters)[0];
    if (nearest === undefined) return [`${what}: nothing of ours has an edge on this line`];
    return nearest.meters > NEAR_ENOUGH_METERS ? [`${what}: our nearest edge is ${nearest.meters.toFixed(2)} m away (photo ${pixel}, ours ${nearest.at})`] : [];
  }));
}

export function brokenViews(views) {
  return views.flatMap(({ name, month, solvedFrom, sight }) => [
    ...(MONTH.test(month) ? [] : [`${name}: write the month of the picture`]),
    ...(solvedFrom ? [] : [`${name}: write which scanned points the camera was solved from; the place Google gives can be 2 m off`]),
    ...(sight.eye.every(Number.isFinite) ? [] : [`${name}: the eye needs x, y and z`]),
  ]);
}
