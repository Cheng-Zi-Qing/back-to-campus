import { existsSync, readFileSync, readdirSync } from "node:fs";

const RAW = "data/raw";
const LISTS = ["numbered.json", "sources.json"];

const rowsOf = (list) => (Array.isArray(list) ? list.map(([number, title]) => ({ number, title })) : Object.keys(list).map((title, number) => ({ number, title })));
const plainTitle = (title) => title.replace(/^File:/, "").replace(/\.\w+$/, "");

export function namedPhotos(indexes, name) {
  const wanted = name.toLowerCase();
  return indexes.flatMap(({ folder, list, files }) =>
    rowsOf(list).filter(({ title }) => title.toLowerCase().includes(wanted)).flatMap(({ number, title }) => {
      const file = files.find((candidate) => /^\d+\.\w+$/.test(candidate) && Number.parseInt(candidate, 10) === number);
      return file === undefined ? [] : [{ file: `${folder}/${file}`, title: plainTitle(title) }];
    }));
}

export function readPhotoIndexes(root = RAW) {
  if (!existsSync(root)) return [];
  const folders = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => `${root}/${name}`);
  return folders.flatMap((folder) => LISTS.filter((file) => existsSync(`${folder}/${file}`)).map((file) => ({ folder, list: JSON.parse(readFileSync(`${folder}/${file}`, "utf8")), files: readdirSync(folder) })));
}
