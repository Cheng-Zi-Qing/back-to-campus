import { Color, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { requirePresent } from "../invariant";
import type { Random } from "../random";
import { keptTexture } from "../keptPicture";

const SIDE = 1024;
const TILE_RADIANS = 0.16;
const CROWNS = 230;
const LEAVES = 26000;
const SKY = ["#3d5a72", "#587689", "#2b4358"] as const;
const FOLIAGE = ["#0b120b", "#131d10", "#1b2814", "#0f1712"] as const;

function pick(colors: readonly string[], random: Random): string {
  return requirePresent(colors[Math.floor(random() * colors.length)], "color");
}

function wrapped(at: number, reach: number): readonly number[] {
  if (at < reach) return [0, SIDE];
  return at > SIDE - reach ? [0, -SIDE] : [0];
}

function paintCanopy(random: Random): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
  const pen = requirePresent(canvas.getContext("2d", { willReadFrequently: true }), "2d context");
  const blot = (color: string, [x, y, wide, tall]: readonly [number, number, number, number]): void => {
    pen.fillStyle = color;
    for (const dx of wrapped(x, wide)) for (const dy of wrapped(y, wide)) {
      pen.beginPath();
      pen.ellipse(x + dx, y + dy, wide, tall, random() * 0.6 - 0.3, 0, Math.PI * 2);
      pen.fill();
    }
  };
  pen.fillStyle = SKY[0];
  pen.fillRect(0, 0, SIDE, SIDE);
  for (let index = 0; index < 60; index++) blot(pick(SKY, random), [random() * SIDE, random() * SIDE, 40 + random() * 90, 10 + random() * 26]);
  for (let index = 0; index < CROWNS; index++) blot(pick(FOLIAGE, random), [random() * SIDE, random() * SIDE, 30 + random() * 60, 20 + random() * 46]);
  for (let index = 0; index < LEAVES; index++) blot(pick(random() < 0.16 ? SKY : FOLIAGE, random), [random() * SIDE, random() * SIDE, 1 + random() * 4.5, 0.8 + random() * 2.4]);
  pen.filter = "blur(1px)";
  pen.drawImage(canvas, 0, 0);
  return canvas;
}

export function createReflectingGlass(random: Random): MeshPhysicalMaterial {
  const canopy = keptTexture(paintCanopy(random));
  canopy.wrapS = RepeatWrapping;
  canopy.wrapT = RepeatWrapping;
  canopy.colorSpace = SRGBColorSpace;
  canopy.anisotropy = 8;
  const glass = new MeshPhysicalMaterial({ color: 0x070b0b, roughness: 0.03, transparent: true, opacity: 0.62, envMapIntensity: 0.15, emissive: new Color(1, 1, 1), depthWrite: false });
  glass.onBeforeCompile = (shader) => {
    shader.uniforms["uCanopy"] = { value: canopy };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uCanopy;")
      .replace("#include <emissivemap_fragment>", /* glsl */ `
        vec3 mirrored = inverseTransformDirection(reflect(-normalize(vViewPosition), normalize(vNormal)), viewMatrix);
        vec2 canopySpot = vec2(atan(mirrored.x, mirrored.z), mirrored.y) / ${TILE_RADIANS.toFixed(2)};
        float grazing = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 3.0);
        totalEmissiveRadiance = texture2D(uCanopy, canopySpot).rgb * mix(0.42, 1.0, grazing);
      `);
  };
  return glass;
}
