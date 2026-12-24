import {
  BackSide, FloatType, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, ShaderMaterial,
  SphereGeometry, Vector2, Vector3, WebGLRenderTarget,
} from "three";
import type { Texture, WebGLRenderer } from "three";
import { requirePresent } from "../invariant";
import type { Random } from "../random";
import type { Direction } from "../sunset/sunDirection";
import { createCloudNoise } from "./cloudNoise";

const CLEAR_SIZE = { width: 1024, height: 512 } as const;
const CLOUD_SIZE = { width: 4096, height: 1024 } as const;
const TILES = { columns: 16, rows: 8 } as const;
const TILE_COUNT = TILES.columns * TILES.rows;
const KEYFRAME_SECONDS = 6;
const WIND = new Vector2(0.075, -0.032);
const NOISE_SIZE = 64;
const SKY_RADIUS = 3500;
const HORIZON_SAMPLES = 24;
const HORIZON_ROW = 0.17;

const SCATTERING_GLSL = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uSunSeen;
  uniform vec3 uSunLow;
  uniform float uCloudCover;
  uniform vec2 uDrift;
  uniform float uAge;
  varying vec2 vUv;

  const float PI = 3.14159265;
  const float GROUND = 6360.0;
  const float TOP = 6460.0;
  const vec3 RAYLEIGH = vec3(5.802e-3, 13.558e-3, 33.1e-3);
  const float MIE = 5.5e-3;
  const vec3 OZONE = vec3(0.650e-3, 1.881e-3, 0.085e-3);
  const float SUN_POWER = 20.0;

  float sphereExit(vec3 origin, vec3 ray, float radius) {
    float b = dot(origin, ray);
    return -b + sqrt(max(b * b - dot(origin, origin) + radius * radius, 0.0));
  }

  vec3 densities(float altitude) {
    return vec3(exp(-altitude / 8.0), exp(-altitude / 1.2), max(0.0, 1.0 - abs(altitude - 25.0) / 15.0));
  }

  vec3 extinction(vec3 amount) {
    return RAYLEIGH * amount.x + vec3(MIE * 1.1) * amount.y + OZONE * amount.z;
  }

  vec3 sunlightAt(vec3 position) {
    float span = sphereExit(position, uSunLow, TOP) / 24.0;
    vec3 amount = vec3(0.0);
    for (int index = 0; index < 24; index++) {
      float altitude = length(position + uSunLow * (float(index) + 0.5) * span) - GROUND;
      amount += densities(max(altitude, -0.5)) * span;
    }
    return exp(-extinction(amount));
  }

  float phaseMie(float cosine, float g) {
    return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * cosine, 1.5));
  }

  vec3 scatteredLight(vec3 ray, float reach) {
    vec3 origin = vec3(0.0, GROUND + 0.22, 0.0);
    float cosine = dot(ray, uSunSeen);
    float rayleighPhase = 3.0 / (16.0 * PI) * (1.0 + cosine * cosine);
    float miePhase = phaseMie(cosine, 0.76);
    vec3 amount = vec3(0.0);
    vec3 light = vec3(0.0);
    float previous = 0.0;
    for (int index = 0; index < 40; index++) {
      float share = (float(index) + 1.0) / 40.0;
      float far = reach * share * share;
      float span = far - previous;
      vec3 position = origin + ray * (previous + span * 0.5);
      previous = far;
      vec3 local = densities(length(position) - GROUND);
      amount += local * span * 0.5;
      vec3 seen = exp(-extinction(amount));
      amount += local * span * 0.5;
      vec3 sunlight = sunlightAt(position);
      vec3 single = sunlight * (RAYLEIGH * local.x * rayleighPhase + MIE * local.y * miePhase);
      vec3 repeated = (sunlight * 0.055 + vec3(0.0035, 0.0055, 0.0095)) * (RAYLEIGH * local.x + MIE * local.y);
      light += seen * (single + repeated) * span;
    }
    return light * SUN_POWER;
  }

  float remap(float value, float low, float high) {
    return clamp((value - low) / (high - low), 0.0, 1.0);
  }

  float cloudDensity(vec3 position, float base, float thickness) {
    float height = (length(position) - GROUND - base) / thickness;
    if (height < 0.0 || height > 1.0) return 0.0;
    vec2 flat2 = position.xz - uDrift;
    float weather = texture(uNoise, vec3(flat2 / 74.0, 0.37 + uAge * 0.0006)).r * 0.62 + texture(uNoise, vec3(flat2 / 21.0, 0.81 + uAge * 0.0012)).r * 0.38;
    float cover = smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.2, weather);
    vec3 cell = vec3(flat2.x, (length(position) - GROUND) * 1.6 + uAge * 0.006, flat2.y);
    float shape = texture(uNoise, cell / 7.5).r * 0.5 + texture(uNoise, cell / 3.1).g * 0.5;
    float profile = smoothstep(0.0, 0.22, height) * smoothstep(1.0, 0.35, height);
    float body = remap(shape * profile, 1.0 - cover * 0.78, 1.0);
    float fine = texture(uNoise, cell / 0.95).g * 0.6 + texture(uNoise, cell / 0.41).r * 0.4;
    return remap(body, fine * 0.32, 1.0);
  }

  vec4 marchClouds(vec3 ray, vec3 ambientHigh, vec3 ambientLow) {
    vec3 origin = vec3(0.0, GROUND + 0.22, 0.0);
    const float BASE = 3.6;
    const float THICKNESS = 0.85;
    float near = sphereExit(origin, ray, GROUND + BASE);
    float far = min(sphereExit(origin, ray, GROUND + BASE + THICKNESS), near + 14.0);
    float span = (far - near) / 56.0;
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    float cosine = dot(ray, uSunSeen);
    float phase = mix(phaseMie(cosine, 0.78), phaseMie(cosine, -0.2), 0.45) + 0.05;
    vec3 sunlight = sunlightAt(origin + ray * near + vec3(0.0, 0.3, 0.0)) * SUN_POWER;
    float clear = 1.0;
    vec3 light = vec3(0.0);
    for (int index = 0; index < 56; index++) {
      vec3 position = origin + ray * (near + (float(index) + jitter) * span);
      float density = cloudDensity(position, BASE, THICKNESS);
      if (density <= 0.001) continue;
      float shade = 0.0;
      float reach = 0.06;
      for (int step2 = 0; step2 < 6; step2++) {
        vec3 probe = position + (uSunLow + vec3(0.0, 0.03, 0.0)) * reach;
        shade += cloudDensity(probe, BASE, THICKNESS) * reach;
        reach *= 1.9;
      }
      float height = clamp((length(position) - GROUND - BASE) / THICKNESS, 0.0, 1.0);
      float direct = exp(-shade * 3.4) + 0.32 * exp(-shade * 0.8);
      vec3 ambient = mix(ambientLow, ambientHigh, height);
      float seen = exp(-density * span * 7.0);
      vec3 glow = sunlight * direct * phase * 2.4 + ambient * 0.62;
      light += clear * (1.0 - seen) * glow;
      clear *= seen;
      if (clear < 0.02) break;
    }
    float distanceFade = exp(-near / 85.0);
    return vec4(light, 1.0 - (1.0 - clear) * distanceFade) * vec4(vec3(distanceFade), 1.0);
  }

  vec4 highCirrus(vec3 ray) {
    vec3 origin = vec3(0.0, GROUND + 0.22, 0.0);
    float distanceAway = sphereExit(origin, ray, GROUND + 9.5);
    vec3 position = origin + ray * distanceAway;
    vec2 flow = mat2(0.86, 0.51, -0.51, 0.86) * (position.xz - uDrift * 1.7);
    vec2 bend = vec2(texture(uNoise, vec3(flow / 48.0, 0.15)).r, texture(uNoise, vec3(flow / 41.0, 0.63)).r) * 2.6;
    vec2 strand = (flow + bend) * vec2(0.16, 1.0);
    float fibre = texture(uNoise, vec3(strand / 11.0, 0.22)).r * 0.5 + texture(uNoise, vec3(strand / 4.3, 0.55)).r * 0.3 + texture(uNoise, vec3(strand / 1.7, 0.9)).r * 0.2;
    float patches = smoothstep(0.42, 0.72, texture(uNoise, vec3(flow / 95.0, 0.48)).r);
    float amount = smoothstep(0.42, 0.78, fibre) * patches * 0.3 * exp(-distanceAway / 130.0);
    float phase = phaseMie(dot(ray, uSunSeen), 0.7) + 0.09;
    return vec4(sunlightAt(position) * SUN_POWER * phase * 1.7 * amount, 1.0 - amount * 0.55);
  }

`;

const RAY_GLSL = /* glsl */ `
  vec3 rayThrough(vec2 uv) {
    float azimuth = (uv.x - 0.5) * 2.0 * PI;
    float elevation = uv.y * uv.y * 0.5 * PI;
    return vec3(cos(azimuth) * cos(elevation), max(sin(elevation), 0.002), sin(azimuth) * cos(elevation));
  }
`;

const CLEAR_SKY_SHADER = /* glsl */ `
  ${SCATTERING_GLSL}
  ${RAY_GLSL}
  void main() {
    vec3 ray = normalize(rayThrough(vUv));
    gl_FragColor = vec4(scatteredLight(ray, sphereExit(vec3(0.0, GROUND + 0.22, 0.0), ray, TOP)), 1.0);
  }
`;

const CLOUD_SHADER = /* glsl */ `
  uniform sampler2D uClearSky;
  ${SCATTERING_GLSL}
  ${RAY_GLSL}
  void main() {
    vec3 ray = normalize(rayThrough(vUv));
    vec3 ambientHigh = textureLod(uClearSky, vec2(0.5, 0.98), 0.0).rgb;
    vec3 ambientLow = textureLod(uClearSky, vec2(vUv.x, 0.3), 0.0).rgb * 0.6;
    vec4 cirrus = highCirrus(ray);
    vec4 clouds = marchClouds(ray, ambientHigh, ambientLow);
    gl_FragColor = vec4(cirrus.rgb * clouds.a + clouds.rgb, cirrus.a * clouds.a);
  }
`;

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const DOME_VERTEX = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 turned = viewMatrix * vec4(position, 0.0);
    gl_Position = projectionMatrix * vec4(turned.xyz, 1.0);
    gl_Position.z = gl_Position.w * 0.999999;
  }
`;

const DOME_FRAGMENT = /* glsl */ `
  uniform sampler2D uClearSky;
  uniform sampler2D uCloudsBefore;
  uniform sampler2D uCloudsAfter;
  uniform vec2 uDriftSinceBefore;
  uniform vec2 uDriftSinceAfter;
  uniform float uBlend;
  uniform vec3 uSunSeen;
  uniform vec3 uDiscColor;
  varying vec3 vRay;
  const float CLOUD_HEIGHT = 4.0;

  vec2 spotOf(vec3 ray) {
    float elevation = asin(clamp(ray.y, 0.0, 1.0));
    return vec2(atan(ray.z, ray.x) / 6.2831853 + 0.5, sqrt(elevation / 1.5707963));
  }

  vec4 driftedClouds(sampler2D clouds, vec3 ray, vec2 drift) {
    float reach = CLOUD_HEIGHT / max(ray.y + 0.035, 0.035);
    vec3 moved = normalize(vec3(ray.x * reach - drift.x, ray.y * reach, ray.z * reach - drift.y));
    return textureLod(clouds, spotOf(moved), 0.0);
  }

  void main() {
    vec3 ray = normalize(vRay);
    vec3 above = normalize(vec3(ray.x, max(ray.y, 0.002), ray.z));
    vec4 clouds = mix(driftedClouds(uCloudsBefore, above, uDriftSinceBefore), driftedClouds(uCloudsAfter, above, uDriftSinceAfter), uBlend);
    float angle = acos(clamp(dot(ray, uSunSeen), -1.0, 1.0));
    float disc = smoothstep(0.0056, 0.0046, angle) * mix(0.55, 1.0, sqrt(max(0.0, 1.0 - pow(min(angle / 0.0056, 1.0), 2.0))));
    vec3 color = (textureLod(uClearSky, spotOf(above), 0.0).rgb + uDiscColor * disc) * clouds.a + clouds.rgb;
    vec3 groundGlow = textureLod(uClearSky, vec2(0.5, 0.9), 0.0).rgb * vec3(0.42, 0.38, 0.27);
    gl_FragColor = vec4(mix(color, groundGlow, smoothstep(0.0, -0.1, ray.y)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type SkyColor = readonly [number, number, number];
export type ScatteredSky = Readonly<{ dome: Mesh; lighting: Texture; horizon: readonly SkyColor[]; advance: (elapsedSeconds: number) => void }>;
export type SkySpec = Readonly<{ sunSeen: Direction; sunLow: Direction; sunOnClouds: Direction; cloudCover: number; discColor: SkyColor; random: Random }>;

export function createScatteredSky(renderer: WebGLRenderer, spec: SkySpec): ScatteredSky {
  const uniforms = {
    uNoise: { value: createCloudNoise(NOISE_SIZE, spec.random) },
    uSunSeen: { value: new Vector3(spec.sunSeen.x, spec.sunSeen.y, spec.sunSeen.z) },
    uSunLow: { value: new Vector3(spec.sunLow.x, spec.sunLow.y, spec.sunLow.z) },
    uCloudCover: { value: spec.cloudCover },
    uDrift: { value: new Vector2() },
    uAge: { value: 0 },
    uClearSky: { value: null as Texture | null },
  };
  const clearSky = createPainter(renderer, CLEAR_SKY_SHADER, uniforms);
  const clouds = createPainter(renderer, CLOUD_SHADER, { ...uniforms, uSunLow: { value: new Vector3(spec.sunOnClouds.x, spec.sunOnClouds.y, spec.sunOnClouds.z) } });
  const clearTarget = createPanorama(CLEAR_SIZE.width, CLEAR_SIZE.height);
  clearSky.paint(clearTarget, 0, TILE_COUNT);
  uniforms.uClearSky.value = clearTarget.texture;

  const setMoment = (seconds: number): void => {
    uniforms.uAge.value = seconds;
    uniforms.uDrift.value.copy(WIND).multiplyScalar(seconds);
  };
  const [first, second, third] = [0, 1, 2].map(() => createPanorama(CLOUD_SIZE.width, CLOUD_SIZE.height));
  let before = { target: requirePresent(first, "cloud panorama"), seconds: 0 };
  let after = { target: requirePresent(second, "cloud panorama"), seconds: KEYFRAME_SECONDS };
  let next = { target: requirePresent(third, "cloud panorama"), seconds: 2 * KEYFRAME_SECONDS };
  let paintedTiles = 0;
  for (const frame of [before, after]) {
    setMoment(frame.seconds);
    clouds.paint(frame.target, 0, TILE_COUNT);
  }

  const domeUniforms = {
    uClearSky: { value: clearTarget.texture },
    uCloudsBefore: { value: before.target.texture },
    uCloudsAfter: { value: after.target.texture },
    uDriftSinceBefore: { value: new Vector2() },
    uDriftSinceAfter: { value: new Vector2() },
    uBlend: { value: 0 },
    uSunSeen: uniforms.uSunSeen,
    uDiscColor: { value: new Vector3() },
  };
  const dome = createDome(domeUniforms);
  const lighting = bakeLighting(renderer, domeUniforms);
  const horizon = readHorizon(renderer, domeUniforms);
  domeUniforms.uDiscColor.value.set(...spec.discColor);

  const paintAhead = (progress: number): void => {
    const wanted = Math.min(TILE_COUNT, Math.ceil(progress * 1.15 * TILE_COUNT));
    if (wanted <= paintedTiles) return;
    setMoment(next.seconds);
    clouds.paint(next.target, paintedTiles, wanted);
    paintedTiles = wanted;
  };
  return {
    dome,
    lighting,
    horizon,
    advance: (elapsedSeconds) => {
      if (elapsedSeconds >= after.seconds) {
        paintAhead(1);
        const recycled = before.target;
        [before, after] = [after, next];
        next = { target: recycled, seconds: after.seconds + KEYFRAME_SECONDS };
        paintedTiles = 0;
        domeUniforms.uCloudsBefore.value = before.target.texture;
        domeUniforms.uCloudsAfter.value = after.target.texture;
      }
      const progress = Math.min(1, Math.max(0, (elapsedSeconds - before.seconds) / KEYFRAME_SECONDS));
      paintAhead(progress);
      domeUniforms.uBlend.value = progress;
      domeUniforms.uDriftSinceBefore.value.copy(WIND).multiplyScalar(elapsedSeconds - before.seconds);
      domeUniforms.uDriftSinceAfter.value.copy(WIND).multiplyScalar(elapsedSeconds - after.seconds);
    },
  };
}

type Uniforms = Record<string, { value: unknown }>;
type Painter = Readonly<{ paint: (target: WebGLRenderTarget, fromTile: number, toTile: number) => void }>;

function createPanorama(width: number, height: number): WebGLRenderTarget {
  return new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping });
}

function createPainter(renderer: WebGLRenderer, fragmentShader: string, uniforms: Uniforms): Painter {
  const material = new ShaderMaterial({ uniforms, vertexShader: FULLSCREEN_VERTEX, fragmentShader, depthTest: false, depthWrite: false });
  const scene = new Scene();
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    paint: (target, fromTile, toTile) => {
      const [tileWidth, tileHeight] = [target.width / TILES.columns, target.height / TILES.rows];
      const { autoClear } = renderer;
      renderer.autoClear = false;
      target.scissorTest = true;
      for (let tile = fromTile; tile < toTile; tile++) {
        target.scissor.set((tile % TILES.columns) * tileWidth, Math.floor(tile / TILES.columns) * tileHeight, tileWidth, tileHeight);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      }
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
    },
  };
}

function createDome(uniforms: Uniforms): Mesh {
  const material = new ShaderMaterial({ name: "ScatteredSky", uniforms, vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: BackSide, depthWrite: false });
  const dome = new Mesh(new SphereGeometry(SKY_RADIUS, 96, 48), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

function bakeLighting(renderer: WebGLRenderer, uniforms: Uniforms): Texture {
  const scene = new Scene();
  scene.add(createDome(uniforms));
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0, 0.1, SKY_RADIUS * 2);
  generator.dispose();
  return texture;
}

function readHorizon(renderer: WebGLRenderer, { uClearSky, uCloudsBefore }: Pick<Uniforms, "uClearSky" | "uCloudsBefore">): SkyColor[] {
  const small = new WebGLRenderTarget(HORIZON_SAMPLES, 1, { type: FloatType, depthBuffer: false });
  const averaging = /* glsl */ `
    uniform sampler2D uClearSky;
    uniform sampler2D uCloudsBefore;
    varying vec2 vUv;
    void main() {
      vec3 total = vec3(0.0);
      for (int index = 0; index < 32; index++) {
        vec2 spot = vec2(vUv.x + (float(index) - 15.5) / 32.0 / ${HORIZON_SAMPLES}.0, ${HORIZON_ROW});
        vec4 clouds = texture2D(uCloudsBefore, spot);
        total += texture2D(uClearSky, spot).rgb * clouds.a + clouds.rgb;
      }
      gl_FragColor = vec4(total / 32.0, 1.0);
    }
  `;
  createPainter(renderer, averaging, { uClearSky: uClearSky ?? { value: null }, uCloudsBefore: uCloudsBefore ?? { value: null } }).paint(small, 0, TILE_COUNT);
  const pixels = new Float32Array(HORIZON_SAMPLES * 4);
  renderer.readRenderTargetPixels(small, 0, 0, HORIZON_SAMPLES, 1, pixels);
  small.dispose();
  return Array.from({ length: HORIZON_SAMPLES }, (_, index) => [pixels[index * 4] ?? 0, pixels[index * 4 + 1] ?? 0, pixels[index * 4 + 2] ?? 0] as const);
}
