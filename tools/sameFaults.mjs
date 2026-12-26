export const UNSEEN = { pixels: 20, most: 1 };

export const sameFaults = ({ pictures, states }) => [
  ...pictures.filter(({ pixels, most }) => pixels > UNSEEN.pixels || most > UNSEEN.most).map(({ name, pixels, most }) => `${name}: ${pixels} pixels differ, by up to ${most} of 255`),
  ...states.filter(({ before, after }) => before !== after).map(({ step }) => `after "${step}" the page is in another state than before`),
];
