import type { Group } from "three";
import { createFutureHelmet } from "./futureHelmet";
import { GLASSES, HELMET_STYLES, LIGHT_LINES, STYLE_RANGES } from "./helmetStyle";
import type { Glass, HelmetStyle, HelmetStyleName, LightLine, StyleRange } from "./helmetStyle";

type Words = readonly [en: string, zh: string];
type Hands = Readonly<{ say: (words: Words) => string; changed: () => void }>;
type Tint = "shell" | "mirror" | "light" | "metal" | "accent";

const KEPT = "figureStudioHelmet";
const NAMES: Readonly<Record<HelmetStyleName, Words>> = { campus: ["Chosen", "已选定"], raptor: ["A Raptor", "A 猛禽"], orbit: ["B Orbit", "B 轨道"], racer: ["C Racer", "C 竞速"], stealth: ["D Stealth", "D 暗夜"] };
const GLASS_NAMES: Readonly<Record<Glass, Words>> = { full: ["Full glass", "整片"], beak: ["Beak", "鹰喙"], band: ["Band", "窄带"] };
const LIGHT_NAMES: Readonly<Record<LightLine, Words>> = { edge: ["Glass edge", "面罩边光"], halo: ["Halo", "环形光"], spine: ["Spine", "头顶光"] };
const RANGE_NAMES: Readonly<Record<StyleRange, Words>> = { tail: ["Tail", "后脑尾翼"], jaw: ["Jaw", "下巴尖度"], bars: ["Face bars", "护脸杠"], stripes: ["Stripes", "头顶条纹"], fins: ["Fins", "背鳍"], vents: ["Vents", "进气口"], gloss: ["Gloss", "亮度光泽"], glow: ["Glow", "灯光强度"] };
const TINT_NAMES: Readonly<Record<Tint, Words>> = { shell: ["Shell", "外壳"], mirror: ["Glass", "面罩"], light: ["Light", "灯光"], metal: ["Bars", "护脸杠颜色"], accent: ["Stripes", "条纹颜色"] };
const COUNTED: readonly StyleRange[] = ["bars", "stripes", "fins", "vents"];
const FINE_STEP = 0.05;

const keysOf = <Key extends string>(record: Readonly<Record<Key, unknown>>): readonly Key[] => Object.keys(record) as Key[];
const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

function keptStyle(): HelmetStyle {
  return { ...HELMET_STYLES.campus, ...(JSON.parse(window.localStorage.getItem(KEPT) ?? "{}") as Partial<HelmetStyle>) };
}

export function createHelmetPanel(panel: HTMLElement, { say, changed }: Hands): Readonly<{ helmet: () => Group }> {
  let style = keptStyle();
  const shown: (() => void)[] = [];
  const show = (): void => { for (const refresh of shown) refresh(); };

  function change(part: Partial<HelmetStyle>): void {
    style = { ...style, ...part };
    window.localStorage.setItem(KEPT, JSON.stringify(style));
    show();
    changed();
  }

  function row(): HTMLElement {
    const made = Object.assign(document.createElement("div"), { className: "row" });
    panel.append(made);
    return made;
  }

  function choice(within: HTMLElement, { words, press, isOn }: Readonly<{ words: Words; press: () => void; isOn: () => boolean }>): void {
    const made = Object.assign(document.createElement("button"), { type: "button", textContent: say(words) });
    made.addEventListener("click", press);
    shown.push(() => made.setAttribute("aria-pressed", String(isOn())));
    within.append(made);
  }

  function field(words: Words, { input, read, write }: Readonly<{ input: HTMLInputElement; read: () => string; write: (value: string) => void }>): void {
    input.addEventListener("input", () => write(input.value));
    shown.push(() => { input.value = read(); });
    const label = document.createElement("label");
    label.append(say(words), input);
    panel.append(label);
  }

  const styles = row();
  for (const name of keysOf(HELMET_STYLES)) choice(styles, { words: NAMES[name], press: () => change(HELMET_STYLES[name]), isOn: () => JSON.stringify({ ...HELMET_STYLES[name] }) === JSON.stringify(style) });
  const glasses = row();
  for (const glass of GLASSES) choice(glasses, { words: GLASS_NAMES[glass], press: () => change({ glass }), isOn: () => style.glass === glass });
  const lights = row();
  for (const line of LIGHT_LINES) choice(lights, { words: LIGHT_NAMES[line], press: () => change({ lights: style.lights.includes(line) ? style.lights.filter((one) => one !== line) : [...style.lights, line] }), isOn: () => style.lights.includes(line) });
  for (const name of keysOf(STYLE_RANGES)) {
    const [min, max] = STYLE_RANGES[name];
    const input = Object.assign(document.createElement("input"), { type: "range", min: String(min), max: String(max), step: String(COUNTED.includes(name) ? 1 : FINE_STEP) });
    field(RANGE_NAMES[name], { input, read: () => String(style[name]), write: (value) => change({ [name]: Number(value) }) });
  }
  for (const name of keysOf(TINT_NAMES)) field(TINT_NAMES[name], { input: Object.assign(document.createElement("input"), { type: "color" }), read: () => hex(style[name]), write: (value) => change({ [name]: Number.parseInt(value.slice(1), 16) }) });
  choice(row(), { words: ["Copy this helmet", "复制这套设置"], press: () => void window.navigator.clipboard.writeText(JSON.stringify(style)), isOn: () => false });
  show();
  return { helmet: () => createFutureHelmet(style) };
}
