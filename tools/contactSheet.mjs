const COLUMNS = 2;
const SHEET = { width: 1600, height: 100 };
const JPEG_QUALITY = 78;
const MARKUP = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const STYLE = "body{margin:0;display:grid;font:20px sans-serif}figure{margin:0}img{width:100%;display:block}.picture{position:relative}.box{position:absolute;box-sizing:border-box;outline:2px solid #ff00c8}.box span{position:absolute;left:0;top:100%;margin-top:3px;font-size:13px;white-space:nowrap;background:#ff00c8;color:#fff;padding:0 3px}";
const percent = (share) => `${Number((share * 100).toFixed(2))}%`;

export function boxMarks(boxes = []) {
  return boxes.map(({ name, box: [left, top, right, bottom] }) => {
    const text = name.replace(/[&<>]/g, (letter) => MARKUP[letter]);
    return `<div class="box" style="left:${percent(left)};top:${percent(top)};width:${percent(right - left)};height:${percent(bottom - top)}"><span>${text}</span></div>`;
  });
}

export async function saveContactSheet(browser, shots, path) {
  const figures = shots.map(({ label, image, boxes }) => `<figure><div class="picture"><img src="data:image/png;base64,${image.toString("base64")}">${boxMarks(boxes).join("")}</div><figcaption>${label}</figcaption></figure>`);
  const page = await browser.newPage({ viewport: SHEET });
  await page.setContent(`<style>${STYLE}body{grid-template-columns:repeat(${Math.min(COLUMNS, shots.length)},1fr)}</style>${figures.join("")}`);
  await page.screenshot({ path, type: "jpeg", quality: JPEG_QUALITY, fullPage: true });
  await page.close();
}
