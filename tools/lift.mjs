const FIELD_OF_VIEW = 58;
const ARRIVE_MS = 30_000;
const CLEARLY_ABOVE = 0.5;

export async function liftTo(page, { heading, pitch }, meters) {
  await page.evaluate(() => window.campusInspector.standAt(undefined));
  await page.waitForFunction((height) => window.campusInspector.haze().height < height, meters, { timeout: ARRIVE_MS });
  await page.evaluate(([compass, tilt, up, fov]) => {
    const [x, y, z] = window.campusInspector.eye();
    window.campusInspector.standAt({ eye: [x, y - window.campusInspector.haze().height + up, z], compass, pitch: tilt, fov, size: [0, 0] });
  }, [(-heading * 180) / Math.PI, (pitch * 180) / Math.PI, meters + CLEARLY_ABOVE, FIELD_OF_VIEW]);
  await page.waitForFunction((height) => window.campusInspector.haze().height > height, meters, { timeout: ARRIVE_MS });
}

export const comeDown = (page) => page.evaluate(() => window.campusInspector.standAt(undefined));
