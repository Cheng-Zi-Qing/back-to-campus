const LOUDEST_GUST_DECIBELS = -39;
const MOST_SWELL_DECIBELS = 15;
const MOST_HISS_SHARE = 0.52;

const FARTHEST_APART = { ground: 45, clouds: 90 };
const degreesApart = (one, other) => Math.abs(((((one - other) * 180) / Math.PI + 540) % 360 + 360) % 360 - 180);

export function directionFaults({ ground, clouds, cloudsTurnBack }, wind) {
  const against = Object.entries({ ground, clouds }).flatMap(([kind, moves]) => moves.map(({ what, toward }) => ({ what, apart: degreesApart(toward, wind), most: FARTHEST_APART[kind] })).filter(({ apart, most }) => apart > most));
  return [
    ...against.map(({ what, apart, most }) => `not the same wind: ${what} moves ${Math.round(apart)}° away from the way the grass leans, at most ${most}°`),
    ...(cloudsTurnBack ? ["the photographed clouds turn round and drift back against the wind"] : []),
  ];
}

export function windFaults(heard) {
  const levels = heard.map(({ decibels }) => decibels);
  const [quietest, loudest] = [Math.min(...levels), Math.max(...levels)];
  const hissiest = Math.max(...heard.map(({ hissShare }) => hissShare));
  return [
    loudest > LOUDEST_GUST_DECIBELS && `the wind is too loud: a gust reaches ${loudest.toFixed(0)} dB, the level the user accepted is under ${LOUDEST_GUST_DECIBELS} dB`,
    loudest - quietest > MOST_SWELL_DECIBELS && `gusts burst out: ${(loudest - quietest).toFixed(0)} dB louder than the lull, at most ${MOST_SWELL_DECIBELS}`,
    hissiest > MOST_HISS_SHARE && `the wind hisses: ${Math.round(hissiest * 100)}% of the sound is above 2000 Hz, at most ${Math.round(MOST_HISS_SHARE * 100)}%`,
  ].filter(Boolean);
}
