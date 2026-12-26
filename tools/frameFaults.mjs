export const LIMITS = { milliseconds: 1000 / 60 };

export const spreadOut = (places, meters) =>
  places.reduce((chosen, place) => (chosen.some(({ x, z }) => Math.hypot(place.x - x, place.z - z) < meters) ? chosen : [...chosen, place]), []);

export const middleOne = (views) => views.toSorted((one, other) => one.triangles - other.triangles)[Math.floor(views.length / 2)];

export function heaviest(views, count) {
  const byTriangles = views.toSorted((one, other) => other.triangles - one.triangles);
  const byCalls = views.toSorted((one, other) => other.calls - one.calls);
  const inTurn = byTriangles.flatMap((view, index) => [view, byCalls[index]]);
  return inTurn.filter(({ place }, index) => inTurn.findIndex((other) => other.place === place) === index).slice(0, count);
}

export const frameFaults = (measured) =>
  measured.filter(({ milliseconds }) => milliseconds > LIMITS.milliseconds).map(({ place, time, milliseconds }) => `${place} at ${time}: ${milliseconds.toFixed(1)} ms for one picture, at most ${LIMITS.milliseconds.toFixed(1)} for 60 a second`);
