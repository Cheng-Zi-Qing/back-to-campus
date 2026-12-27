import { shareAt } from "./daylightFaults.mjs";

const LUMINANCE = [0.2126, 0.7152, 0.0722];
const GLOWS_BY = 64;
const EDGE_PIXELS = 2;
const BAR_PIXELS = 6;
const SMALLEST_WINDOW = 200;
const LEAST_LIGHT = 0.004;
const FEWEST_VIEWS = 20;
const THIRD = 1 / 3;
const LEAST_RISE_SHARE = 0.15;
const BUTTONS_OF_STREET_VIEW = [[0, 0, 0.22, 0.28], [0, 0.82, 0.17, 1], [0.89, 0, 1, 0.08], [0.93, 0.76, 1, 1]];
export const FEWEST_WINDOWS = 6;

const toLinear = Float64Array.from({ length: 256 }, (_, byte) => (byte / 255 <= 0.04045 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4));

function spreadAlong(mask, { width, height }, reach, isAny) {
  const pass = (source, step, count, lines, lineStep) => {
    const out = new Uint8Array(source.length);
    for (let line = 0; line < lines; line++) {
      for (let at = 0; at < count; at++) {
        let found = !isAny;
        for (let near = Math.max(0, at - reach); near <= Math.min(count - 1, at + reach); near++) if ((source[line * lineStep + near * step] === 1) === isAny) { found = isAny; break; }
        out[line * lineStep + at * step] = found ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(mask, 1, width, height, width), width, height, width, 1);
}

export function stencilOf(dark, marked, size) {
  const { width, height } = size;
  const glows = Uint8Array.from({ length: width * height }, (_, pixel) => (marked[pixel * 4] - dark[pixel * 4] > GLOWS_BY && marked[pixel * 4 + 2] - dark[pixel * 4 + 2] > GLOWS_BY ? 1 : 0));
  for (const [left, top, right, bottom] of BUTTONS_OF_STREET_VIEW) {
    for (let row = Math.floor(top * height); row < bottom * height; row++) glows.fill(0, row * width + Math.floor(left * width), row * width + Math.floor(right * width));
  }
  return spreadAlong(glows, size, EDGE_PIXELS, false);
}

export function windowsOf(stencil, size) {
  const joined = spreadAlong(stencil, size, BAR_PIXELS, true);
  const windows = [];
  for (let start = 0; start < joined.length; start++) {
    if (joined[start] !== 1) continue;
    const [open, panes] = [[start], []];
    joined[start] = 0;
    while (open.length > 0) {
      const pixel = open.pop();
      if (stencil[pixel] === 1) panes.push(pixel);
      const column = pixel % size.width;
      for (const next of [column > 0 ? pixel - 1 : -1, column < size.width - 1 ? pixel + 1 : -1, pixel - size.width, pixel + size.width]) {
        if (joined[next] !== 1) continue;
        joined[next] = 0;
        open.push(next);
      }
    }
    if (panes.length > SMALLEST_WINDOW) windows.push(panes);
  }
  return windows;
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (values) => Math.sqrt(mean(values.map((value) => (value - mean(values)) ** 2)));

export function glassOf(pixels, windows, { width, height }) {
  const measured = windows.map((panes) => {
    const lights = panes.map((pixel) => LUMINANCE.reduce((sum, share, channel) => sum + share * toLinear[pixels[pixel * 4 + channel]], 0));
    const light = mean(lights);
    const variance = lights.reduce((sum, value) => sum + (value - light) ** 2, 0) / lights.length;
    return { row: mean(panes.map((pixel) => Math.floor(pixel / width))), light, within: Math.sqrt(variance) / Math.max(light, LEAST_LIGHT) };
  });
  const rows = measured.map(({ row }) => row);
  const [upperEdge, lowerEdge] = [shareAt(rows, THIRD), shareAt(rows, 1 - THIRD)];
  const lightWhere = (isWanted) => shareAt(measured.filter(isWanted).map(({ light }) => light), 0.5);
  const isTall = Math.max(...rows) - Math.min(...rows) > LEAST_RISE_SHARE * height;
  return {
    light: shareAt(measured.map(({ light }) => light), 0.5),
    apart: spread(measured.map(({ light }) => Math.log(Math.max(light, LEAST_LIGHT)))),
    within: shareAt(measured.map(({ within }) => within), 0.5),
    upper: isTall ? lightWhere(({ row }) => row <= upperEdge) / Math.max(LEAST_LIGHT, lightWhere(({ row }) => row >= lowerEdge)) : null,
  };
}

export function spreadOver(views, name) {
  const values = views.map((view) => view[name]).filter((value) => value !== null);
  return { low: shareAt(values, 0.25), middle: shareAt(values, 0.5), high: shareAt(values, 0.75) };
}

const JUDGED = {
  light: ["windows are too dark", "windows are too bright"],
  apart: ["windows are too much alike", "windows differ too much from one another"],
  upper: ["upper windows are not bright enough beside lower ones", "upper windows are too bright beside lower ones"],
};

export function glassFaults(photos, ours) {
  if (photos.length < FEWEST_VIEWS) return [`only ${photos.length} views with photos, at least ${FEWEST_VIEWS} are needed`];
  return Object.entries(JUDGED).flatMap(([name, [tooLow, tooHigh]]) => {
    const seen = spreadOver(photos, name);
    const { middle } = spreadOver(ours, name);
    if (middle >= seen.low && middle <= seen.high) return [];
    return [`${middle < seen.low ? tooLow : tooHigh}: ${middle.toFixed(3)}, photos ${seen.low.toFixed(3)} to ${seen.high.toFixed(3)}`];
  });
}
