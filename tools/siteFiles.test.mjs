import { describe, expect, it } from "vitest";
import { downloadsIn, isOnSite, leaksIn, privateNotes, siteHeaders, siteName, withAnalytics, withEarlyDownloads } from "./siteFiles.mjs";

describe("isOnSite", () => {
  it.each(["index.html", "map.html", "_headers", "assets/map-abc.js", "sky/sunny_cumulus.jpg", "sound/trees_in_wind.mp3", "textures/leaves/blade_0.png", "schools/ui/map.json", "schools/ui/terrain.heights", "schools/ui/ground.webp", "schools/ui/aerial.webp", "schools/ui/aerial-small.webp", "schools/ui/ground-small.webp", "schools/ui/roads-small.webp"])("keeps %s", (file) => {
    expect(isOnSite(file, "ui")).toBe(true);
  });

  it.each(["samples/hall_corner.glb", "samples/photos/front.jpg", "schools/nu/map.json", "schools/ui/memories.json", "schools/ui/photo.jpg", "private/schools/ui/memories.json", ".env"])("leaves out %s", (file) => {
    expect(isOnSite(file, "ui")).toBe(false);
  });
});

describe("leaksIn", () => {
  it("finds a private note without repeating it", () => {
    const leaks = leaksIn([{ file: "assets/map.js", text: 'const a="we met under this tree"' }], ["we met under this tree"]);
    expect(leaks).toEqual(["assets/map.js holds a private note"]);
  });

  it("finds a folder of somebody's computer and an e-mail address", () => {
    expect(leaksIn([{ file: "a.js", text: "/Users/someone/work" }, { file: "b.json", text: "write to someone@example.com" }], [])).toEqual(["a.js holds a folder of this computer", "b.json holds an e-mail address"]);
  });

  it("passes ordinary code", () => {
    expect(leaksIn([{ file: "a.js", text: "const speed = 3; // three.js @license" }], ["a private note"])).toEqual([]);
  });
});

describe("downloadsIn", () => {
  it("names every file a download manager would take away from the page", () => {
    expect(downloadsIn(["map.html", "schools/ui/terrain.i16.gz", "schools/ui/roofs.ZIP"])).toEqual(["schools/ui/terrain.i16.gz", "schools/ui/roofs.ZIP"].map((file) => `${file} ends like a download: a visitor's download manager saves it at every visit`));
  });

  it("passes the heights under the name the site gives them", () => {
    expect(downloadsIn(["schools/ui/terrain.heights", "schools/ui/roofs.heights", "assets/map-abc.js"])).toEqual([]);
  });
});

describe("siteHeaders", () => {
  it("calls the heights a type that a download manager leaves to the page, tried with Neat Download Manager", () => {
    const LEFT_ALONE = ["application/json", "image/webp", "application/wasm"];
    const [, type] = /^\/schools\/\*\.heights\n {2}Content-Type: (.+)$/m.exec(siteHeaders()) ?? [];
    expect(LEFT_ALONE).toContain(type);
  });

  it("lets a visitor keep the map, whose address changes with it", () => {
    expect(siteHeaders()).toContain("/schools/*\n  Cache-Control: public, max-age=31536000, immutable\n");
  });
});

describe("privateNotes", () => {
  it("leaves out what places.json already says in public", () => {
    expect(privateNotes([{ note: "Physics building" }, { note: "we met here" }, {}], [{ note: "Physics building" }])).toEqual(["we met here"]);
  });
});

describe("siteName", () => {
  it("gives the preview an address of its own", () => {
    expect([siteName("ui", "live"), siteName("ui", "preview")]).toEqual(["ui", "ui-preview"]);
  });
});

describe("withAnalytics", () => {
  const PAGE = "<body><p>campus</p></body>";

  it("adds the beacon of the school at the end of the page", () => {
    const page = withAnalytics(PAGE, "0123456789abcdef0123456789abcdef");
    expect(page).toContain(`data-cf-beacon='{"token":"0123456789abcdef0123456789abcdef"}'></script></body>`);
  });

  it("leaves the page alone when the school has none", () => {
    expect(withAnalytics(PAGE, undefined)).toBe(PAGE);
  });

  it("refuses anything that is not a public site token", () => {
    expect(() => withAnalytics(PAGE, "'><script>")).toThrow("analyticsToken");
  });
});

describe("withEarlyDownloads", () => {
  const page = "<html><head><title>x</title></head><body></body></html>";

  it("asks for the map with the very addresses the program uses, before the program runs", () => {
    const early = withEarlyDownloads(page, { schoolId: "ui", version: "abc123", landmarks: "assets/landmarks-Xy_1.js" });
    const head = early.slice(0, early.indexOf("</head>"));
    for (const file of ["map.json", "terrain.heights", "roofs.heights"]) expect(head).toContain(`<link rel="preload" as="fetch" crossorigin href="/schools/ui/${file}?v=abc123">`);
    expect(head).toContain('<link rel="modulepreload" crossorigin href="/assets/landmarks-Xy_1.js">');
  });

  it("leaves the pictures out, since they would share the line with the terrain and bring the first view later", () => {
    expect(withEarlyDownloads(page, { schoolId: "ui", version: "abc123" })).not.toContain(".webp");
  });

  it("works for a school without buildings made by hand", () => {
    expect(withEarlyDownloads(page, { schoolId: "nu", version: "abc123" })).not.toContain("modulepreload");
  });
});
