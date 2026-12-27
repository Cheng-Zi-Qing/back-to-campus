import { moveTo, turnTo } from "./openMap.mjs";

const TURNS_INTO_HAWK = "KeyE";
const SET_DOWN_BELOW_METERS = 4;
const RISE_MS = 30_000;
const SETTLE_MS = 1200;
const WHOLE = { left: 0, top: 0, right: 1, bottom: 1 };

export const asPicture = (bytes, kind = "png") => `data:image/${kind};base64,${bytes.toString("base64")}`;

export function patchesOf(page, picture, count, boxes) {
  return page.evaluate(async ([data, places, size]) => {
    const image = await createImageBitmap(await (await fetch(data)).blob());
    const context = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true });
    return places.map(({ left, top, right, bottom }) => {
      context.drawImage(image, left * image.width, top * image.height, (right - left) * image.width, (bottom - top) * image.height, 0, 0, size, size);
      const { data: bytes } = context.getImageData(0, 0, size, size);
      return Array.from({ length: size * size }, (_, pixel) => [...bytes.slice(pixel * 4, pixel * 4 + 3)]);
    });
  }, [picture, boxes, count]);
}

export const blocksOf = async (page, picture, count, box = WHOLE) => (await patchesOf(page, picture, count, [box]))[0];

const isStillAt = (page, pose) => page.evaluate((hash) => window.location.hash === `#${hash}`, pose);

async function setDownAsHawk(page, pose) {
  await moveTo(page, pose);
  await page.waitForFunction((height) => window.campusInspector.haze().height < height, SET_DOWN_BELOW_METERS, { timeout: RISE_MS });
  await page.keyboard.press(TURNS_INTO_HAWK);
}

export async function pictureFrom(page, { x, z, heading = 0 }, { pitch, meters, clip }) {
  const pose = [x, z, heading, pitch].join(",");
  if (!(await isStillAt(page, pose))) await setDownAsHawk(page, pose);
  await page.keyboard.down("Space");
  await page.waitForFunction((height) => window.campusInspector.haze().height > height, meters, { timeout: RISE_MS });
  await page.keyboard.up("Space");
  await page.waitForTimeout(SETTLE_MS);
  return asPicture(await page.screenshot({ clip }));
}

export function aerialBox(aerial, { x, z }, meters) {
  const across = (east) => (east - aerial.west) / (aerial.east - aerial.west);
  const along = (south) => (south - aerial.north) / (aerial.south - aerial.north);
  return { left: across(x - meters / 2), right: across(x + meters / 2), top: along(z - meters / 2), bottom: along(z + meters / 2) };
}

export async function turnToDay(page) {
  await page.waitForFunction(() => window.campusInspector !== undefined);
  await turnTo(page, "day");
}
