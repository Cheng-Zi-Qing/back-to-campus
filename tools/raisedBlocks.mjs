const OVERHEAD = 1.9;

export function wallsOnTheGround(walls, { rails, heightAt }) {
  const overhead = new Set(rails.filter(({ ring, level }) => ring.every(([x, z]) => level > heightAt(x, z) + OVERHEAD)).map(({ ring }) => ring));
  return walls.filter((ring) => !overhead.has(ring));
}
