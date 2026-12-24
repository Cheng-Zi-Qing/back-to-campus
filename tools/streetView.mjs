const EARTH_RADIUS = 6378137;
const degrees = (radians) => (radians * 180) / Math.PI;
const radians = (angle) => (angle * Math.PI) / 180;
const STAND_BACK = { least: 16, share: 0.62 };
const LOOK_UP = 0.08;

export function streetViewLink({ x, z, heading, pitch }, center) {
  const scale = Math.cos(radians(center.latitude));
  const north = EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + radians(center.latitude) / 2)) - z / scale;
  const latitude = degrees(2 * Math.atan(Math.exp(north / EARTH_RADIUS)) - Math.PI / 2);
  const longitude = center.longitude + degrees(x / scale / EARTH_RADIUS);
  const compass = Math.round((360 - degrees(heading)) % 360 + 360) % 360;
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${latitude.toFixed(6)},${longitude.toFixed(6)}&heading=${compass}&pitch=${Math.round(degrees(pitch))}`;
}

export function fourSides({ west, east, north, south }) {
  const [x, z] = [(west + east) / 2, (north + south) / 2];
  const back = (length) => Math.max(STAND_BACK.least, length * STAND_BACK.share);
  const rounded = (view) => ({ ...view, x: Math.round(view.x * 10) / 10, z: Math.round(view.z * 10) / 10, pitch: LOOK_UP });
  return [
    { name: "east", x: east + back(south - north), z, heading: 1.571 },
    { name: "south", x, z: south + back(east - west), heading: 0 },
    { name: "west", x: west - back(south - north), z, heading: -1.571 },
    { name: "north", x, z: north - back(east - west), heading: 3.142 },
  ].map(rounded);
}
