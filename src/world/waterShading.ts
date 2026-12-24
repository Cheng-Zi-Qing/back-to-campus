import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three";
import type { IUniform, ShaderMaterial } from "three";
import { InvariantError } from "../invariant";
import type { Random } from "../random";
import { createWaveTile } from "./waveTile";

export type ShaderEdit = readonly [from: string, to: string];
export type WaterShading = Readonly<{ header: string; edits: readonly ShaderEdit[]; uniforms: Readonly<Record<string, IUniform>>; random: Random }>;

const WAVES = { size: 512, longest: 4, shortest: 90, spread: 1.5, sharpness: 0.55 } as const;
const SHARED_HEADER = /* glsl */ `
  uniform sampler2D uWaves;
  uniform vec3 uBodyLight;

  vec3 waveLayer( vec2 spot, vec3 layer, float drift ) {
    vec2 downwind = vec2( cos( layer.y ), sin( layer.y ) );
    vec2 aligned = vec2( dot( spot, downwind ), dot( spot, vec2( -downwind.y, downwind.x ) ) );
    vec3 wave = texture2D( uWaves, ( aligned - vec2( time * drift, 0.0 ) ) / layer.x ).xyz * layer.z;
    return vec3( downwind * wave.x + vec2( -downwind.y, downwind.x ) * wave.y, wave.z );
  }

  vec3 roughReflection( vec2 mirrored, vec2 blur ) {
    vec3 sum = texture2D( mirrorSampler, mirrored ).rgb * 0.28;
    sum += texture2D( mirrorSampler, mirrored + blur * vec2( 1.0, 0.5 ) ).rgb * 0.18;
    sum += texture2D( mirrorSampler, mirrored + blur * vec2( -1.0, -0.5 ) ).rgb * 0.18;
    sum += texture2D( mirrorSampler, mirrored + blur * vec2( -0.6, 1.0 ) ).rgb * 0.18;
    return sum + texture2D( mirrorSampler, mirrored + blur * vec2( 0.6, -1.0 ) ).rgb * 0.18;
  }
`;

export function shadeWater(material: ShaderMaterial, { header, edits, uniforms, random }: WaterShading): void {
  Object.assign(material.uniforms, uniforms, { uWaves: { value: waveTexture(random) }, uBodyLight: { value: new Color(1, 1, 1) } });
  const opening: ShaderEdit = ["void main() {", `${SHARED_HEADER}${header}\nvoid main() {`];
  material.fragmentShader = [opening, ...edits].reduce((shader, [from, to]) => {
    if (!shader.includes(from)) throw new InvariantError(`Water shader no longer contains: ${from}`);
    return shader.replace(from, to);
  }, material.fragmentShader);
}

function waveTexture(random: Random): DataTexture {
  const { size, heights, slopesX, slopesZ } = createWaveTile(WAVES, random);
  const pixels = new Uint16Array(size * size * 4);
  heights.forEach((height, index) => pixels.set([slopesX[index] ?? 0, slopesZ[index] ?? 0, height, 1].map((value) => DataUtils.toHalfFloat(value)), index * 4));
  const texture = new DataTexture(pixels, size, size, RGBAFormat, HalfFloatType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return texture;
}
