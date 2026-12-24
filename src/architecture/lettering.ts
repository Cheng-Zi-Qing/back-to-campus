import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import type { Matrix4 } from "three";
import { requirePresent } from "../invariant";

type LetterLine = Readonly<{ text: string; font: string; baseline: number; stretch?: number }>;

export type Lettering = Readonly<{ width: number; height: number; color: string; background?: string; lines: readonly LetterLine[] }>;

export function createLettering({ width, height, color, background, lines }: Lettering): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * height) / width);
  const brush = requirePresent(canvas.getContext("2d"), "lettering canvas");
  if (background !== undefined) {
    brush.fillStyle = background;
    brush.fillRect(0, 0, canvas.width, canvas.height);
  }
  brush.fillStyle = color;
  brush.textAlign = "center";
  for (const { text, font, baseline, stretch = 1 } of lines) {
    brush.font = font;
    brush.setTransform(1, 0, 0, stretch, 0, baseline);
    brush.fillText(text, 512, 0, 1000);
  }
  const lettering = new CanvasTexture(canvas);
  lettering.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map: lettering, transparent: true, roughness: 0.6 }));
}

export type Sign = Lettering & Readonly<{ matrix: Matrix4 }>;

export function createSign({ matrix, ...lettering }: Sign): Mesh {
  const mesh = createLettering(lettering);
  mesh.applyMatrix4(matrix);
  return mesh;
}
