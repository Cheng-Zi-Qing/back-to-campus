import type { WebGLRenderer } from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";

type Switch = Pick<Pass, "enabled">;
type Picture = Readonly<{ renderer: WebGLRenderer; composer: EffectComposer; occlusion: Switch; withoutOcclusion: Switch; passes: Readonly<Record<string, Switch>> }>;

const FEW_PIXELS = 0.25;

export function createEffects({ renderer, composer, occlusion, withoutOcclusion, passes }: Picture): Readonly<Record<string, () => () => void>> {
  const switchedOff = (pass: Switch) => (): (() => void) => {
    const { enabled } = pass;
    pass.enabled = false;
    return () => { pass.enabled = enabled; };
  };
  return {
    "15 of 16 pixels": () => {
      const ratio = renderer.getPixelRatio();
      composer.setPixelRatio(ratio * FEW_PIXELS);
      return () => composer.setPixelRatio(ratio);
    },
    "shadow map": () => {
      renderer.shadowMap.autoUpdate = false;
      return () => { renderer.shadowMap.autoUpdate = true; };
    },
    "corner shading": () => {
      occlusion.enabled = false;
      withoutOcclusion.enabled = true;
      return () => {
        occlusion.enabled = true;
        withoutOcclusion.enabled = false;
      };
    },
    ...Object.fromEntries(Object.entries(passes).map(([name, pass]) => [name, switchedOff(pass)])),
  };
}
