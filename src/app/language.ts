export type Language = "en" | "zh";
export type Memory = Pick<Storage, "getItem" | "setItem">;
type Phrase = Readonly<Record<Language, string>>;

export const WORDS = {
  title: { en: "Back to Campus", zh: "重返校园" },
  otherLanguage: { en: "中文", zh: "English" },
  readingMap: { en: "Reading the map…", zh: "正在读取地图…" },
  layingGround: { en: "Laying out the ground and water…", zh: "正在铺开地形和水面…" },
  raisingBuildings: { en: "Raising buildings, planting trees…", zh: "正在盖楼、种树…" },
  drawingFirstView: { en: "Drawing the first view…", zh: "正在画第一眼…" },
  missingMap: { en: "No map yet. First run: pnpm school", zh: "还没有地图，先运行：pnpm school" },
  drawnLook: { en: "Adventure look", zh: "冒险画风" },
  realLook: { en: "Realistic look", zh: "写实画风" },
  walk: { en: "Walk", zh: "走" },
  run: { en: "Run", zh: "跑" },
  flyUp: { en: "Fly up", zh: "上升" },
  flyDown: { en: "Fly down", zh: "下降" },
  dragKey: { en: "Drag", zh: "拖动" },
  look: { en: "Look around", zh: "转头" },
  spaceKey: { en: "Space", zh: "空格" },
  day: { en: "Day / sunset", zh: "白天 / 晚霞" },
  overhead: { en: "Overhead", zh: "俯瞰" },
  map: { en: "Map", zh: "地图" },
  takePhoto: { en: "Take a photo", zh: "拍照" },
  sound: { en: "Sound", zh: "声音" },
  soundOn: { en: "Turn sound on", zh: "打开声音" },
  soundOff: { en: "Turn sound off", zh: "关闭声音" },
  photo: { en: "Photo", zh: "拍照" },
  switchLanguage: { en: "Switch language", zh: "切换语言" },
  openMap: { en: "Open the campus map", zh: "打开校园地图" },
  campusMap: { en: "Campus map", zh: "校园地图" },
  searchBuildings: { en: "Search buildings", zh: "搜楼名" },
  places: { en: "Places", zh: "地点" },
  closeMap: { en: "Close the map", zh: "关闭地图" },
  atlasHint: { en: "Click to go there · Drag to move · Scroll to zoom", zh: "点一处就走过去 · 拖动平移 · 滚轮缩放" },
  nothingFound: { en: "No building with that name", zh: "没有这个名字的楼" },
} as const satisfies Readonly<Record<string, Phrase>>;

export type WordKey = keyof typeof WORDS;
export type Speaker = Readonly<{ say: (key: WordKey) => string; language: () => Language; toggle: () => void; onChange: (listener: () => void) => void }>;

const MEMORY_KEY = "back-to-campus.language";
const PAGE_LANGUAGE: Readonly<Record<Language, string>> = { en: "en", zh: "zh-CN" };

export function createSpeaker(memory: Memory): Speaker {
  let language: Language = memory.getItem(MEMORY_KEY) === "zh" ? "zh" : "en";
  const listeners: (() => void)[] = [];
  return {
    language: () => language,
    say: (key) => WORDS[key][language],
    onChange: (listener) => { listeners.push(listener); },
    toggle: () => {
      language = language === "en" ? "zh" : "en";
      memory.setItem(MEMORY_KEY, language);
      for (const listener of listeners) listener();
    },
  };
}

const isWord = (key: string | undefined): key is WordKey => key !== undefined && key in WORDS;

export function translatePage(page: Document, { say, language }: Speaker): void {
  page.documentElement.lang = PAGE_LANGUAGE[language()];
  for (const element of page.querySelectorAll<HTMLElement>("[data-say], [data-say-label], [data-say-placeholder]")) {
    const { say: text, sayLabel: label, sayPlaceholder: placeholder } = element.dataset;
    if (isWord(text)) element.textContent = say(text);
    if (isWord(label)) element.setAttribute("aria-label", say(label));
    if (isWord(placeholder)) element.setAttribute("placeholder", say(placeholder));
  }
}
