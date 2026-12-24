const LOUDEST_GUST_DECIBELS = -39;
const MOST_SWELL_DECIBELS = 15;
const MOST_HISS_SHARE = 0.52;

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
