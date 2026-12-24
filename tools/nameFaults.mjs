export const FARTHEST_NAMED_METERS = 15;

export function borrowedNames(labels) {
  const wrong = labels.filter(({ name, metersToBuilding, isInGround }) => name !== undefined && !isInGround && metersToBuilding > FARTHEST_NAMED_METERS);
  const byName = Map.groupBy(wrong, ({ name }) => name);
  return [...byName].map(([name, members]) => ({ name, spots: members.length, farthest: members.toSorted((a, b) => b.metersToBuilding - a.metersToBuilding)[0] })).toSorted((a, b) => b.spots - a.spots);
}

export function unsourcedNames(places, { known }) {
  return places.filter(({ name, nameSource }) => !known.has(name) && !nameSource).map(({ name }) => name);
}
