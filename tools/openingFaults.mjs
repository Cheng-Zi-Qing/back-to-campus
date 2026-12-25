export const LIMITS = { visibleSeconds: 7, megabytes: 10, queuedSeconds: 0.5, blockMs: 500 };

const PART_OF_THE_VIEW = /^(schools|sky|textures)\//;

export function readOpening({ visibleAt, files, blocks }) {
  const needed = files.filter(({ end }) => end <= visibleAt);
  const scripts = needed.filter(({ name }) => /\.js(\?|$)/.test(name));
  const ready = Math.max(0, ...scripts.map(({ end }) => end));
  const queued = needed.filter(({ start, name }) => start > ready && PART_OF_THE_VIEW.test(name)).toSorted((a, b) => b.start - a.start);
  return {
    visibleSeconds: visibleAt / 1000,
    megabytes: needed.reduce((sum, { bytes }) => sum + bytes, 0) / 1e6,
    queuedSeconds: queued.length === 0 ? 0 : (queued[0].start - ready) / 1000,
    lastQueued: queued[0]?.name,
    blockMs: Math.max(0, ...blocks.filter(({ start }) => start < visibleAt).map(({ duration }) => duration)),
  };
}

export const bestOf = (openings) => openings.reduce((best, opening) => (opening.visibleSeconds < best.visibleSeconds ? { ...opening, blockMs: Math.min(best.blockMs, opening.blockMs) } : { ...best, blockMs: Math.min(best.blockMs, opening.blockMs) }));

export function openingFaults({ visibleSeconds, megabytes, queuedSeconds, lastQueued, blockMs }) {
  return [
    visibleSeconds > LIMITS.visibleSeconds && `shows the campus only after ${visibleSeconds.toFixed(1)} s, limit ${LIMITS.visibleSeconds}`,
    megabytes > LIMITS.megabytes && `needs ${megabytes.toFixed(1)} MB before the first view, limit ${LIMITS.megabytes}`,
    queuedSeconds > LIMITS.queuedSeconds && `asks for ${lastQueued} ${queuedSeconds.toFixed(1)} s after the program is there, limit ${LIMITS.queuedSeconds}`,
    blockMs > LIMITS.blockMs && `freezes for ${Math.round(blockMs)} ms before the first view, limit ${LIMITS.blockMs}`,
  ].filter(Boolean);
}
