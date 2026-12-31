import { describe, expect, it } from "vitest";
import { faultsOf, filesIn, liveOf, newsOf, tagFor, versionBefore, wordFor } from "./onlineRules.mjs";

const live = { harness: "a".repeat(40), school: "b".repeat(40), map: "xx-map-1" };
const next = { harness: "c".repeat(40), school: "d".repeat(40), map: "xx-map-1" };
const ready = { runs: [{ databaseId: 1, status: "completed", conclusion: "success" }], live, next, isHarnessAhead: true, isSchoolAhead: true, hasMap: true };

describe("putting the site online", () => {
  it("finds nothing against newer finished work", () => {
    expect(faultsOf(ready)).toEqual([]);
  });

  it("waits for a publication that is running", () => {
    expect(faultsOf({ ...ready, runs: [{ databaseId: 7, status: "in_progress", conclusion: "" }, ...ready.runs] })[0]).toContain("running (7)");
  });

  it("refuses when nothing is new", () => {
    expect(faultsOf({ ...ready, next: live })[0]).toContain("nothing is new");
  });

  it("refuses to take back what is online by going around it", () => {
    expect(faultsOf({ ...ready, isHarnessAhead: false })[0]).toContain("harness");
    expect(faultsOf({ ...ready, isSchoolAhead: false })[0]).toContain("school");
  });

  it("refuses a map nobody can load yet", () => {
    expect(faultsOf({ ...ready, hasMap: false, next: { ...next, map: "xx-map-2" } })[0]).toContain("xx-map-2");
  });

  it("asks for a word that changes with every version, so that a yes holds only for what was shown", () => {
    expect(wordFor(next)).toBe("ddddddd-ccccccc");
    expect(wordFor(live)).not.toBe(wordFor(next));
  });

  it("says what goes along, and whether the map changes", () => {
    const news = newsOf({ live, next: { ...next, map: "xx-map-2" }, harnessCommits: ["c1 clouds"], schoolCommits: Array.from({ length: 27 }, (_, count) => `s${count}`) }).join("\n");
    expect(news).toContain("c1 clouds");
    expect(news).toContain("school: 27 new");
    expect(news).toContain("and 2 more");
    expect(news).toContain("xx-map-1 becomes xx-map-2");
  });

  it("takes the last publication that worked as what is online", () => {
    expect(liveOf([{ databaseId: 3, conclusion: "" }, { databaseId: 2, conclusion: "failure" }, { databaseId: 1, conclusion: "success" }]).databaseId).toBe(1);
  });
});

describe("going back", () => {
  it("leads to the version before the one that is online", () => {
    const tags = ["online-20261231-0759", "ui-map-13", "online-20261230-1528", "online-20270101-1000"];
    expect(tagFor(new Date("2026-12-31T07:59:40Z"))).toBe("online-20261231-0759");
    expect(versionBefore(tags, "online-20261231-0759")).toBe("online-20261230-1528");
    expect(versionBefore(tags, "online-20261230-1528")).toBeUndefined();
    expect(versionBefore(tags, undefined)).toBeUndefined();
  });
});

describe("looking at the live site", () => {
  it("asks for every file the page names itself, each once", () => {
    expect(filesIn('<link href="/assets/a.js"><script src="/assets/a.js"></script><link href="/schools/xx/map.json?v=1"><link href="data:image/svg+xml,x">')).toEqual(["/assets/a.js", "/schools/xx/map.json?v=1"]);
  });
});
