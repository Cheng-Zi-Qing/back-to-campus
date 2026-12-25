import { colorOf } from "./surfaceFaults.mjs";

export async function meanColors(browser, image, boxes) {
  const page = await browser.newPage();
  const colors = await page.evaluate(async ([encoded, parts]) => {
    const bytes = Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    return parts.map(([left, top, right, bottom]) => {
      const [x, y] = [Math.round(left * bitmap.width), Math.round(top * bitmap.height)];
      const [width, height] = [Math.max(1, Math.round((right - left) * bitmap.width)), Math.max(1, Math.round((bottom - top) * bitmap.height))];
      const { data } = context.getImageData(x, y, width, height);
      const sums = [0, 0, 0];
      for (let index = 0; index < data.length; index += 4) for (const channel of [0, 1, 2]) sums[channel] += data[index + channel];
      return sums.map((sum) => sum / (width * height));
    });
  }, [image.toString("base64"), boxes]);
  await page.close();
  return colors.map(colorOf);
}
