import { FloatType, HalfFloatType, Vector2, WebGLRenderTarget } from "three";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { N8AOPass } from "n8ao";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { createSunShafts } from "../atmosphere/sunShafts";
import type { SunShafts } from "../atmosphere/sunShafts";
import { WEATHER } from "../atmosphere/weather";
import { createCornerShading } from "./cornerShading";
import { createDrawnGrade } from "./drawnGrade";

const BLOOM = { radius: 0.75, threshold: 1.6 } as const;

export type Picture = Readonly<{
  renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; composer: EffectComposer; draw: () => void; fitWindow: () => void;
  shafts: SunShafts; bloom: UnrealBloomPass; occlusion: N8AOPass; withoutOcclusion: RenderPass; drawnGrade: ReturnType<typeof createDrawnGrade>; smoothEdges: SMAAPass;
}>;

export function createPicture(renderer: WebGLRenderer, { scene, camera }: Readonly<{ scene: Scene; camera: PerspectiveCamera }>): Picture {
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
  const occlusion = createCornerShading(scene, camera);
  if (renderer.capabilities.reversedDepthBuffer) occlusion.beautyRenderTarget.depthTexture.type = FloatType;
  const withoutOcclusion = new RenderPass(scene, camera);
  withoutOcclusion.enabled = false;
  const shafts = createSunShafts();
  const bloom = new UnrealBloomPass(new Vector2(1, 1), WEATHER.sunset.glow.bloom, BLOOM.radius, BLOOM.threshold);
  const drawnGrade = createDrawnGrade();
  const smoothEdges = new SMAAPass();
  for (const pass of [occlusion, withoutOcclusion, shafts.pass, bloom, new OutputPass(), drawnGrade, smoothEdges]) composer.addPass(pass);

  function fitWindow(): void {
    const { width, height } = renderer.getSize(new Vector2());
    if (width !== window.innerWidth || height !== window.innerHeight) renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  return { renderer, scene, camera, composer, draw: () => composer.render(), fitWindow, shafts, bloom, occlusion, withoutOcclusion, drawnGrade, smoothEdges };
}
