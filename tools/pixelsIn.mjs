export const pixelsIn = async (page, bytes, { width, height }) => Uint8ClampedArray.from(Buffer.from(await page.evaluate(async ([data, wide, high]) => {
  const image = await createImageBitmap(await (await fetch(`data:;base64,${data}`)).blob());
  const context = new OffscreenCanvas(wide, high).getContext("2d");
  context.drawImage(image, 0, 0, wide, high);
  const { data: raw } = context.getImageData(0, 0, wide, high);
  let text = "";
  for (let start = 0; start < raw.length; start += 32768) text += String.fromCharCode(...raw.subarray(start, start + 32768));
  return btoa(text);
}, [bytes.toString("base64"), width, height]), "base64"));
