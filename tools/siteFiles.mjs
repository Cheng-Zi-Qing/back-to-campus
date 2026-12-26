const SHARED = [/^(?:index|map)\.html$/, /^_headers$/, /^assets\//, /^sky\//, /^sound\//, /^textures\//];
const MAP_FILES = ["map.json", "aerial.webp", "ground.webp", "roads.webp", "aerial-small.webp", "ground-small.webp", "roads-small.webp", "terrain.i16.gz", "roofs.i16.gz"];
const SIGNS_OF_PRIVACY = [
  { pattern: /\/(?:Users|home)\/[\w.-]+\//, what: "a folder of this computer" },
  { pattern: /[\w.+-]+@[\w-]+\.(?:com|edu|org|net)\b/, what: "an e-mail address" },
];

export const isOnSite = (file, schoolId) => SHARED.some((pattern) => pattern.test(file)) || MAP_FILES.some((name) => file === `schools/${schoolId}/${name}`);

export const leaksIn = (files, notes) => files.flatMap(({ file, text }) => [
  ...(notes.some((note) => text.includes(note)) ? [`${file} holds a private note`] : []),
  ...SIGNS_OF_PRIVACY.filter(({ pattern }) => pattern.test(text)).map(({ what }) => `${file} holds ${what}`),
]);

const SHORTEST_NOTE = 4;
export function privateNotes(memories, places) {
  const published = new Set(places.map(({ note }) => note));
  return memories.map(({ note }) => note).filter((note) => note?.length >= SHORTEST_NOTE && !published.has(note));
}

export const siteName = (schoolId, where) => `${schoolId}${where === "live" ? "" : `-${where}`}`;

const COMPATIBILITY_DATE = "2026-12-01";
export const siteConfig = (name, folder) => ({
  name,
  main: "../site/worker.mjs",
  compatibility_date: COMPATIBILITY_DATE,
  assets: { directory: `../${folder}` },
  durable_objects: { bindings: [{ name: "VISITS", class_name: "VisitCounter" }] },
  migrations: [{ tag: "v1", new_sqlite_classes: ["VisitCounter"] }],
});

const SITE_TOKEN = /^[0-9a-f]{32}$/;
export function withAnalytics(page, token) {
  if (token === undefined) return page;
  if (!SITE_TOKEN.test(token)) throw new Error("analyticsToken in school.json is not a Cloudflare Web Analytics site token");
  return page.replace("</body>", `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token })}'></script></body>`);
}

const NEEDED_FIRST = ["map.json", "terrain.i16.gz", "roofs.i16.gz"];
export function withEarlyDownloads(page, { schoolId, version, landmarks }) {
  const links = NEEDED_FIRST.map((file) => `<link rel="preload" as="fetch" crossorigin href="/schools/${schoolId}/${file}?v=${version}">`);
  const code = landmarks === undefined ? [] : [`<link rel="modulepreload" crossorigin href="/${landmarks}">`];
  return page.replace("</head>", `${[...links, ...code].join("")}</head>`);
}
