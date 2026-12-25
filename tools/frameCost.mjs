import { launch, moveTo, openMap } from "./openMap.mjs";

const ROUNDS = 3;
const FRAMES = 60;
const WARM_UP = 10;
const [module, factoryName, ...poses] = process.argv.slice(2);
if (poses.length === 0) throw new Error("usage: pnpm cost <module.ts> <function returning a Group or pieces> <x,z,heading,pitch> ...");

const withoutFeature = (page) =>
  page.route((url) => url.pathname.endsWith(`/${module}`), async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const declared = `export function ${factoryName}(`;
    if (!source.includes(declared)) throw new Error(`${module} does not export function ${factoryName}`);
    const body = `import { Group as EmptyGroup } from "/node_modules/.vite/deps/three.js";\nexport const ${factoryName} = () => Object.assign(new EmptyGroup(), { [Symbol.iterator]: () => [].values() });\n${source.replace(declared, `function original_${factoryName}(`)}`;
    const three = source.match(/from "([^"]*\/three\.js[^"]*)"/)?.[1];
    if (three === undefined) throw new Error(`${module} does not import three`);
    await route.fulfill({ response, body: body.replace("/node_modules/.vite/deps/three.js", three) });
  });

const medianFrame = (page) =>
  page.evaluate(([frames, warmUp]) => new Promise((resolve) => {
    const times = [];
    const tick = () => {
      times.push(performance.now());
      if (times.length <= frames + warmUp) return requestAnimationFrame(tick);
      const spent = times.slice(1).map((time, index) => time - times[index]).slice(warmUp).sort((a, b) => a - b);
      return resolve(spent[Math.floor(spent.length / 2)]);
    };
    requestAnimationFrame(tick);
  }), [FRAMES, WARM_UP]);

const browser = await launch(["--disable-gpu-vsync", "--disable-frame-rate-limit"]);
const without = await openMap(browser, { pose: poses[0], prepare: withoutFeature });
const withIt = await openMap(browser, { pose: poses[0] });
for (const pose of poses) {
  const spent = { withIt: [], without: [] };
  for (let round = 0; round < ROUNDS; round++) {
    for (const [name, page] of Object.entries({ withIt, without })) {
      await page.bringToFront();
      await moveTo(page, pose);
      await page.waitForTimeout(400);
      spent[name].push(await medianFrame(page));
    }
  }
  const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(ROUNDS / 2)];
  process.stdout.write(`${pose}  with ${middle(spent.withIt).toFixed(1)} ms  without ${middle(spent.without).toFixed(1)} ms  extra ${(middle(spent.withIt) - middle(spent.without)).toFixed(1)} ms\n`);
}
await browser.close();
