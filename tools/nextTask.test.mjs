import { describe, expect, it } from "vitest";
import { nextTask, stepsOf, unchecked, waiting } from "./nextTask.mjs";

const READY = {
  schoolId: "xx", missingTools: [], hasSchool: true, hasMap: true, isAligned: true,
  waitingItems: [],
  places: [{ id: "campus-center", name: "Campus center", detail: "measured" }, { id: "hall", name: "Old Hall", detail: "crafted", hasChecklist: true }],
  openItems: [],
};
const nextOf = (change) => nextTask(stepsOf({ ...READY, ...change }));

describe("what the agent should do next", () => {
  it("installs missing programs before anything else", () => {
    expect(nextOf({ missingTools: ["uv"], hasSchool: false }).todo).toContain("uv");
  });

  it("goes from no school to a map to an aligned map", () => {
    expect(nextOf({ hasSchool: false, hasMap: false, isAligned: false, places: [] }).todo).toContain("pnpm school:new xx");
    expect(nextOf({ hasMap: false, isAligned: false }).todo).toContain("pnpm school xx");
    expect(nextOf({ isAligned: false }).todo).toContain("pnpm school:align xx");
  });

  it("asks for memories while only the starting place is known", () => {
    expect(nextOf({ places: READY.places.slice(0, 1) }).name).toBe("remembered places");
  });

  it("names the first building still to be made", () => {
    const planned = { id: "tower", name: "Bell Tower", detail: "planned", hasChecklist: false };
    expect(nextOf({ places: [...READY.places, planned] })).toMatchObject({ skill: "make-building", todo: expect.stringContaining("pnpm building xx tower") });
  });

  it("asks which building matters when none has been chosen", () => {
    const spot = { id: "lawn", name: "Lawn", detail: "measured", hasChecklist: false };
    expect(nextOf({ places: [READY.places[0], spot] })).toMatchObject({ name: "remembered buildings", todo: expect.stringContaining("ask the user") });
  });

  it("passes over a building that waits for the user or is stuck, and says so when nothing else is left", () => {
    const planned = ["Bell Tower", "Boathouse"].map((name) => ({ id: name.toLowerCase().replace(" ", "-"), name, detail: "planned", hasChecklist: false }));
    const places = [...READY.places, ...planned];
    expect(nextOf({ places, waitingItems: ["`Bell Tower`: waiting for the user"] }).todo).toContain("Boathouse");
    expect(nextOf({ places, waitingItems: ["`Bell Tower` (waiting for the user)", "Boathouse (stuck)"] }).name).toBe("open faults");
  });

  it("lists what waits for the user or is stuck", () => {
    expect(waiting("- [ ] a (stuck)\n- [ ] b\n- [ ] c\n- [x] d (waiting for the user)\n- [ ] e (waiting for the user)\n")).toEqual(["a (stuck)", "e (waiting for the user)"]);
  });

  it("does not accept a building made without a parts list", () => {
    const hasty = { id: "gym", name: "Gym", detail: "crafted", hasChecklist: false };
    expect(nextOf({ places: [...READY.places, hasty] }).todo).toContain("Gym");
  });

  it("takes the top of the open list, then looks for new faults", () => {
    expect(nextOf({ openItems: ["fix the bridge", "later"] }).todo).toContain("fix the bridge");
    expect(nextOf({}).todo).toContain("pnpm patrol xx");
  });

  it("puts a fault the checks measured before new buildings and the written list", () => {
    const planned = { id: "tower", name: "Bell Tower", detail: "planned", hasChecklist: false };
    const measured = { isScored: true, worst: { id: "hall", points: 900, text: "missing at 1,2" } };
    expect(nextOf({ places: [...READY.places, planned], openItems: ["later"], measured }).todo).toContain("hall: missing at 1,2");
    expect(nextOf({ measured: { isScored: false } }).todo).toContain("pnpm score xx --keep");
  });

  it("takes a fault of an important building before one that stands higher in the list", () => {
    const openItems = ["`Parking Ramp`: a sign", "`Old Bell Tower`: a window", "`Hall` needs a photo"];
    expect(nextOf({ openItems, important: ["Old Bell Tower"] }).todo).toContain("Bell Tower");
    expect(nextOf({ openItems, important: ["Hall"] }).todo).toContain("Parking Ramp");
    expect(nextOf({ openItems }).todo).toContain("Parking Ramp");
  });

  it("leaves items that need a photo for last", () => {
    expect(nextOf({ openItems: ["`Hall` north side needs a photo", "fix the bridge"] }).todo).toContain("fix the bridge");
    expect(nextOf({ openItems: ["`Hall` north side needs a photo"] }).todo).toContain("Hall");
  });

  it("reads open items from a progress file and skips finished ones and those waiting for the user", () => {
    expect(unchecked("- [x] done\n- [ ] first\ntext\n- [ ] `Hall`: Street View (waiting for the user)\n- [ ] gate (waiting for the user)\n  - [ ] second\n")).toEqual(["first", "second"]);
  });
});
