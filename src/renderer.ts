import { ACESFilmicToneMapping, HalfFloatType, PCFShadowMap, Vector2, WebGLRenderer, WebGLRenderTarget } from "three";
import type { PerspectiveCamera, Scene } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const MAX_PIXEL_RATIO = 1.5;
const MULTISAMPLES = 4;
const EXPOSURE = 0.5;
const BLOOM = { strength: 0.34, radius: 0.72, threshold: 1.9 } as const;

export type Pipeline = Readonly<{ bloom: UnrealBloomPass; render: () => void }>;

export function createRenderer(container: HTMLElement): WebGLRenderer {
  const renderer = new WebGLRenderer({ powerPreference: "high-performance", reversedDepthBuffer: true });
  renderer.capabilities.getMaxAnisotropy();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  container.append(renderer.domElement);
  return renderer;
}

export function createPipeline(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): Pipeline {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: MULTISAMPLES });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const fitWindow = (): void => {
    const { innerWidth, innerHeight } = window;
    renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", fitWindow);
  fitWindow();
  return { bloom, render: () => composer.render() };
}
