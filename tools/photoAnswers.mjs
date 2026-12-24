export const QUESTIONS = {
  doors: "Is every door, gate, ramp and flight of steps in the photo also in ours, in the same place?",
  windows: "Same number of window rows and columns, same shape and frames?",
  parts: "Go over the photo from top to bottom: roof edge, canopy, balcony, railing, lamps, planters. Is anything missing?",
  extra: "Is there anything in ours that the photo does not show?",
  scale: "Compare with a door or a person: are heights and widths in proportion?",
  joints: "Do walls, roofs and ground meet cleanly? Nothing passing through, no gap, no flicker?",
  support: "Does everything stand on something, and could a person really use it?",
  surface: "Same materials and colors, and the same split of lawn, paving and road?",
};
const VERDICT = /^(ok|guess|fault)\b/;

export function openQuestions({ views }) {
  return views.flatMap(({ name, answers = {} }) => Object.keys(QUESTIONS).flatMap((key) => {
    const answer = answers[key];
    if (answer === undefined || !VERDICT.test(answer)) return [{ view: name, key, state: "not answered" }];
    return answer.startsWith("fault") ? [{ view: name, key, state: answer }] : [];
  }));
}

export const guesses = ({ views }) => views.flatMap(({ name, answers = {} }) => Object.entries(answers).filter(([, answer]) => answer.startsWith("guess")).map(([key, answer]) => ({ view: name, key, state: answer })));
