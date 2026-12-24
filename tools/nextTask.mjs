const OPEN_ITEM = /^\s*- \[ \] (.+)$/gm;
const WAITS_FOR_USER = /等用户|waiting for the user/i;
const LONGEST_ITEM = 160;

export const unchecked = (progress) => [...progress.matchAll(OPEN_ITEM)].map(([, item]) => item.trim()).filter((item) => !WAITS_FOR_USER.test(item));

function buildingStep(schoolId, places) {
  const unmade = places.find(({ detail }) => detail === "planned");
  const unlisted = places.find(({ detail, hasChecklist }) => detail === "crafted" && !hasChecklist);
  const made = places.filter(({ detail }) => detail === "crafted").length;
  const wanted = unmade ?? unlisted;
  const choose = `ask the user which building matters most and mark it "planned" in schools/${schoolId}/places.json`;
  const reason = unmade ? "is still a guess" : "was made without a parts list";
  return {
    name: "remembered buildings", skill: "make-building", isDone: wanted === undefined && made > 0, state: `${made} made, ${places.filter(({ detail }) => detail === "planned").length} to make`,
    todo: wanted ? `${wanted.name} ${reason}: pnpm building ${schoolId} ${wanted.id}` : choose,
  };
}

export function stepsOf({ schoolId, missingTools, hasSchool, hasMap, isAligned, places, openItems }) {
  const [first] = openItems;
  return [
    { name: "programs", skill: "new-school", isDone: missingTools.length === 0, state: missingTools.length === 0 ? "all here" : "missing", todo: `install ${missingTools.join(", ")}` },
    { name: "school files", skill: "new-school", isDone: hasSchool, state: hasSchool ? "here" : "missing", todo: `pnpm school:new ${schoolId} "<full name>" <latitude> <longitude>` },
    { name: "map", skill: "new-school", isDone: hasMap, state: hasMap ? "here" : "missing", todo: `pnpm school ${schoolId}; when it stops halfway, run it again` },
    { name: "alignment", skill: "new-school", isDone: isAligned, state: isAligned ? "measured" : "not measured", todo: `pnpm school:align ${schoolId}, copy the offsets into sourceOffsets, then pnpm school ${schoolId}` },
    { name: "remembered places", skill: "new-school", isDone: places.length > 1, state: `${places.length} listed`, todo: `ask the user for three to five places and add them to schools/${schoolId}/places.json` },
    buildingStep(schoolId, places),
    {
      name: "open faults", skill: "polish-campus", isDone: false, state: `${openItems.length} open`,
      todo: first === undefined ? `find new ones: pnpm patrol ${schoolId} <new seed> <folder outside the project>` : `schools/${schoolId}/PROGRESS.md: ${first.slice(0, LONGEST_ITEM)}`,
    },
  ];
}

export const nextTask = (steps) => steps.find(({ isDone }) => !isDone);
