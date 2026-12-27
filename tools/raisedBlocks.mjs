const OVERHEAD = 1.9;
const RAILING_HEIGHT = 1.1;

export function wallsOnTheGround(walls, { rails, heightAt }) {
  const overhead = new Set(rails.filter(({ ring, level }) => ring.every(([x, z]) => level > heightAt(x, z) + OVERHEAD)).map(({ ring }) => ring));
  return walls.filter((ring) => !overhead.has(ring));
}

export function wallsReaching(walls, { rails, height }) {
  const below = new Set(rails.filter(({ level }) => level + RAILING_HEIGHT < height).map(({ ring }) => ring));
  return walls.filter((ring) => !below.has(ring));
}
