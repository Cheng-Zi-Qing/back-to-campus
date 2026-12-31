const OPEN_ITEM = /^\s*- \[ \] (.+)$/gm;
const SET_ASIDE = /waiting for the user|\(stuck\)/i;
const LONGEST_ITEM = 160;

const NEEDS_PHOTO = /needs a photo/i;
const openItemsOf = (progress) => [...progress.matchAll(OPEN_ITEM)].map(([, item]) => item.trim());

export const unchecked = (progress) => openItemsOf(progress).filter((item) => !SET_ASIDE.test(item));
export const waiting = (progress) => openItemsOf(progress).filter((item) => SET_ASIDE.test(item));

function buildingStep(schoolId, places, waitingItems) {
  const isSetAside = ({ name }) => waitingItems.some((item) => item.includes(name));
  const planned = places.filter(({ detail }) => detail === "planned");
  const unmade = planned.find((place) => !isSetAside(place));
  const unlisted = places.find(({ detail, hasChecklist }) => detail === "crafted" && !hasChecklist);
  const made = places.filter(({ detail }) => detail === "crafted").length;
  const wanted = unmade ?? unlisted;
  const choose = `ask the user which building matters most and mark it "planned" in schools/${schoolId}/places.json`;
  const reason = unmade ? "is still a rough shape, make it next" : "has no parts list yet, start one";
  return {
    name: "remembered buildings", label: "Buildings made by hand", skill: "make-building", isDone: wanted === undefined && made > 0, state: `${made} finished, ${planned.length} to do${planned.some(isSetAside) ? `, ${planned.filter(isSetAside).length} set aside` : ""}`,
    todo: wanted ? `${wanted.name} ${reason}: pnpm building ${schoolId} ${wanted.id}` : choose,
  };
}

const SHORTER = / (?:Museum|Residence Hall)$/;
export const isAbout = (text, names) => names.some((name) => text.includes(name) || text.includes(name.replace(SHORTER, "")));

export const needsPhoto = (item) => NEEDS_PHOTO.test(item);

function measuredStep(schoolId, { worst, isScored }) {
  const todo = worst === undefined ? `pnpm score ${schoolId} --keep` : `${worst.id}: ${worst.text}. Look at the aerial first (pnpm inspect ${schoolId} ${worst.id} <folder>): a building that is gone or new since the scan goes into scanExceptions`;
  return { name: "measured faults", label: "Faults the checks measured", skill: "polish-campus", isDone: isScored && worst === undefined, state: worst === undefined ? (isScored ? "none worth a round" : "never scored") : `worst counts ${worst.points}`, todo };
}

export function stepsOf({ schoolId, missingTools, hasSchool, hasMap, isAligned, places, openItems, waitingItems, important = [], measured = { isScored: true } }) {
  const doable = openItems.filter((item) => !needsPhoto(item));
  const first = doable.find((item) => isAbout(item, important)) ?? doable[0] ?? openItems[0];
  return [
    { name: "programs", label: "Programs installed", skill: "new-school", isDone: missingTools.length === 0, state: missingTools.length === 0 ? "yes" : "no", todo: `install ${missingTools.join(", ")}` },
    { name: "school files", label: "School set up", skill: "new-school", isDone: hasSchool, state: hasSchool ? "yes" : "no", todo: `pnpm school:new ${schoolId} "<full name>" <latitude> <longitude>` },
    { name: "map", label: "Campus map ready", skill: "new-school", isDone: hasMap, state: hasMap ? "yes" : "no", todo: `pnpm school ${schoolId}; when it stops halfway, run it again` },
    { name: "alignment", label: "Map lined up", skill: "new-school", isDone: isAligned, state: isAligned ? "yes" : "no", todo: `pnpm school:align ${schoolId}, copy the offsets into sourceOffsets, then pnpm school ${schoolId}` },
    { name: "remembered places", label: "Your places listed", skill: "new-school", isDone: places.length > 1, state: `${places.length}`, todo: `ask the user for three to five places and add them to schools/${schoolId}/places.json` },
    ...(places.some(({ detail }) => detail === "crafted") ? [measuredStep(schoolId, measured)] : []),
    buildingStep(schoolId, places, waitingItems),
    {
      name: "open faults", label: "Known problems to fix", skill: "polish-campus", isDone: false, state: `${openItems.length}, ${openItems.filter(needsPhoto).length} of them need a photo`,
      todo: first === undefined ? `find new ones: pnpm patrol ${schoolId} <new seed> <folder outside the project>` : `schools/${schoolId}/PROGRESS.md: ${first.slice(0, LONGEST_ITEM)}`,
    },
  ];
}

export const nextTask = (steps) => steps.find(({ isDone }) => !isDone);
