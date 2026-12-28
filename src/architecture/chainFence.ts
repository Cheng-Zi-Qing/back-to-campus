import { DoubleSide, MeshStandardMaterial, RepeatWrapping } from "three";
import type { ColorRepresentation, Texture } from "three";
import { drawTexture } from "../campus/canvasTextures";
import type { Ring } from "../world/rings";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import { addPipeRail } from "./pipeRail";
import type { RailPoint } from "./pipeRail";

export type ChainFence = Readonly<{ path: readonly RailPoint[]; high: number; frame: FacadeMaterial; postsApart?: number; midRail?: number }>;
const POSTS_APART = 2.6;
const CLEAR = 0.05;
const SOLID_HALF = 0.06;
const LINK = { pixels: 256, across: 4, meters: 0.24, wire: 5 } as const;

export function addChainFence(kit: Kit, { path, high, frame, postsApart = POSTS_APART, midRail }: ChainFence): void {
  addPipeRail(kit, { path, heights: midRail === undefined ? [high] : [midRail, high], material: frame, postsApart });
  const panels = path.slice(1).flatMap((to, index) => {
    const from = path[index];
    if (from === undefined) return [];
    return [[[from.x, from.y + CLEAR, from.z], [to.x, to.y + CLEAR, to.z], [to.x, to.y + high, to.z], [from.x, from.y + high, from.z]] as const];
  });
  kit.add("chainLink", quadsGeometry(panels));
}

export const fenceWalls = (path: readonly Readonly<{ x: number; z: number }>[], half: number = SOLID_HALF): readonly Ring[] => path.slice(1).flatMap((to, index): readonly Ring[] => {
  const from = path[index];
  if (from === undefined) return [];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [ax, az] = [((from.z - to.z) / length) * half, ((to.x - from.x) / length) * half];
  return [[[from.x + ax, from.z + az], [to.x + ax, to.z + az], [to.x - ax, to.z - az], [from.x - ax, from.z - az]]];
});

export function drawChainLink(): Texture {
  const { pixels, across, wire, meters } = LINK;
  const texture = drawTexture(pixels, pixels, (brush) => {
    brush.clearRect(0, 0, pixels, pixels);
    brush.strokeStyle = "white";
    brush.lineWidth = wire;
    const step = pixels / across;
    for (let line = -across; line <= across * 2; line++) for (const lean of [-1, 1]) {
      brush.beginPath();
      brush.moveTo(line * step, 0);
      brush.lineTo(line * step + lean * pixels, pixels);
      brush.stroke();
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / meters);
  return texture;
}

export const createChainLinkMaterial = (links: Texture, color: ColorRepresentation): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, map: links, roughness: 0.6, metalness: 0.2, transparent: true, depthWrite: false, side: DoubleSide });
