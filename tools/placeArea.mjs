export const partIds = ({ osm, madeOf = [] }) => [osm?.id, ...madeOf].filter((id) => id !== undefined);

export const buildingsOf = (place, buildings) => buildings.filter(({ id }) => partIds(place).includes(id));

export function areaOfPlace(place, buildings, margin) {
  const corners = buildingsOf(place, buildings).flatMap(({ ring }) => ring);
  if (corners.length === 0) return undefined;
  const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
  return { west: Math.floor(Math.min(...xs)) - margin, east: Math.ceil(Math.max(...xs)) + margin, north: Math.floor(Math.min(...zs)) - margin, south: Math.ceil(Math.max(...zs)) + margin };
}
