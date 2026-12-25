const SENTENCE_END = /[；;。\n]|\.\s/;
const SPOT = /(-?\d{2}\.\d{4,}),\s?(-?\d{2,3}\.\d{4,})(?:\s*(?:朝|facing)\s*(\d+))?/g;
const YEAR = /(?<!\d)(20[0-2]\d)(?=-[01]\d|\s?年)|(?<=\bin )(20[0-2]\d)\b/g;
const NOTHING_NEWER = /没有更新的|nothing newer/;
export const YEARS_UNTIL_OLD = 5;

const yearsIn = (text) => [...text.matchAll(YEAR)].map(([year]) => Number(year));

export const newestYear = (texts) => Math.max(...texts.flatMap(yearsIn));

export function oldViews(text, newest) {
  return text.split(SENTENCE_END).flatMap((sentence) => {
    const [spots, years] = [[...sentence.matchAll(SPOT)], yearsIn(sentence)];
    if (spots.length === 0 || years.length === 0 || NOTHING_NEWER.test(sentence)) return [];
    const year = Math.max(...years);
    return newest - year <= YEARS_UNTIL_OLD ? [] : spots.map(([, latitude, longitude, heading = "0"]) => ({ year, spot: `${latitude},${longitude}`, heading: Number(heading) }));
  });
}
