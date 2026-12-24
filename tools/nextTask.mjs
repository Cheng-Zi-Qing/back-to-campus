const OPEN_ITEM = /^\s*- \[ \] (.+)$/gm;
const SET_ASIDE = /等用户|waiting for the user|卡住|\(stuck\)/i;
const LONGEST_ITEM = 160;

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

export function stepsOf({ schoolId, missingTools, hasSchool, hasMap, isAligned, places, openItems, waitingItems }) {
  const [first] = openItems;
  return [
    { name: "programs", label: "Programs installed", skill: "new-school", isDone: missingTools.length === 0, state: missingTools.length === 0 ? "yes" : "no", todo: `install ${missingTools.join(", ")}` },
    { name: "school files", label: "School set up", skill: "new-school", isDone: hasSchool, state: hasSchool ? "yes" : "no", todo: `pnpm school:new ${schoolId} "<full name>" <latitude> <longitude>` },
    { name: "map", label: "Campus map ready", skill: "new-school", isDone: hasMap, state: hasMap ? "yes" : "no", todo: `pnpm school ${schoolId}; when it stops halfway, run it again` },
    { name: "alignment", label: "Map lined up", skill: "new-school", isDone: isAligned, state: isAligned ? "yes" : "no", todo: `pnpm school:align ${schoolId}, copy the offsets into sourceOffsets, then pnpm school ${schoolId}` },
    { name: "remembered places", label: "Your places listed", skill: "new-school", isDone: places.length > 1, state: `${places.length}`, todo: `ask the user for three to five places and add them to schools/${schoolId}/places.json` },
    buildingStep(schoolId, places, waitingItems),
    {
      name: "open faults", label: "Known problems to fix", skill: "polish-campus", isDone: false, state: `${openItems.length}`,
      todo: first === undefined ? `find new ones: pnpm patrol ${schoolId} <new seed> <folder outside the project>` : `schools/${schoolId}/PROGRESS.md: ${first.slice(0, LONGEST_ITEM)}`,
    },
  ];
}

export const nextTask = (steps) => steps.find(({ isDone }) => !isDone);
