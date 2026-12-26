const MOST_LATE = 0.05;

export const shadowFaults = (views) => {
  if (views.length === 0) return ["no view was looked at"];
  if (views.every(({ late }) => late === 0)) return ["no picture changed at all, so the shadows were not moved"];
  return views.filter(({ late }) => !(late <= MOST_LATE)).map(({ place, time, meters, late }) => `${place}, ${time}: ${(late * 100).toFixed(1)}% of the picture gets a shadow only when one is ${meters} m nearer, at most ${MOST_LATE * 100}%`);
};
