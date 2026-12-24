const COLUMNS = 2;
const SHEET = { width: 1600, height: 100 };
const JPEG_QUALITY = 78;

export async function saveContactSheet(browser, shots, path) {
  const figures = shots.map(({ label, image }) => `<figure><img src="data:image/png;base64,${image.toString("base64")}"><figcaption>${label}</figcaption></figure>`);
  const page = await browser.newPage({ viewport: SHEET });
  await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${Math.min(COLUMNS, shots.length)},1fr);font:20px sans-serif}figure{margin:0}img{width:100%;display:block}</style>${figures.join("")}`);
  await page.screenshot({ path, type: "jpeg", quality: JPEG_QUALITY, fullPage: true });
  await page.close();
}
