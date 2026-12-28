import { Mesh, MeshStandardMaterial } from "three";
import type { Material, Object3D } from "three";
import { InvariantError } from "../invariant";
import type { GlassMirror } from "./glassMirror";
import { withRooms } from "./windowRooms";

export const WINDOW_GLASS = "window glass";
export const WINDOW_BLIND = "window blind";
export const ROOM_SURFACE = "room surface";
const ROOM_BY_DAY = 0.2;
export type WindowLights = Readonly<{ addTo: (material: Material) => void; addToBuildings: (group: Object3D) => void; setGlow: (strength: number) => void }>;

const LIT_SHARE = 0.38;
const ROOM_LIGHT = /* glsl */ `
  vec2 room = floor(vRoom);
  vec2 inside = fract(vRoom);
  vec3 dice = fract(sin(vec3(dot(room, vec2(12.99, 78.23)), dot(room, vec2(39.35, 11.14)), dot(room, vec2(73.16, 52.24)))) * 43758.55);
  float isLit = room.x < 0.0 ? 1.0 : step(1.0 - ${LIT_SHARE}, dice.x);
  vec3 lampColor = mix(vec3(1.0, 0.36, 0.09), vec3(1.0, 0.58, 0.26), dice.y);
  float falloff = mix(0.22, 1.0, smoothstep(0.0, 1.0, inside.y)) * mix(0.55, 1.0, smoothstep(0.0, 0.35, min(inside.x, 1.0 - inside.x)));
  float shelves = 0.35 + 0.3 * fract(sin(floor(inside.x * 9.0) * 91.7) * 437.5);
  if (room.x < 0.0) falloff *= inside.y < shelves ? 0.45 : 1.0;
  totalEmissiveRadiance += lampColor * (isLit * falloff * mix(0.4, 1.0, dice.z) * windowGlow);
`;

export function createWindowLights(mirror?: GlassMirror): WindowLights {
  const glow = { value: 0 };
  const known = new Set<Material>();
  const roomGlow = new Map<MeshStandardMaterial, number>();
  const roomStrength = (evening: number): number => (glow.value > 0 ? evening : evening * ROOM_BY_DAY);
  const addTo = (material: Material): void => {
    if (known.has(material)) return;
    known.add(material);
    material.onBeforeCompile = (shader) => {
      shader.uniforms["windowGlow"] = glow;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRoom;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = uv;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRoom;\nuniform float windowGlow;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${ROOM_LIGHT}`);
      if (material.name === WINDOW_GLASS) mirror?.addTo(shader);
    };
    material.customProgramCacheKey = () => (material.name === WINDOW_GLASS ? "window lights, mirroring" : "window lights");
  };
  return {
    addTo,
    addToBuildings: (group) => group.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const { material } = node as Mesh;
      if (material instanceof MeshStandardMaterial && material.name === ROOM_SURFACE && !roomGlow.has(material)) {
        roomGlow.set(material, material.emissiveIntensity);
        material.emissiveIntensity = roomStrength(material.emissiveIntensity);
      }
      if (Array.isArray(material) || (material.name !== WINDOW_GLASS && material.name !== WINDOW_BLIND)) return;
      if (material instanceof MeshStandardMaterial && (material.map ?? material.bumpMap) !== null) throw new InvariantError(`"${material.name}" cannot carry a pattern: its coordinates count rooms, not meters; name the material "${ROOM_SURFACE}"`);
      node.geometry = withRooms(node.geometry);
      addTo(material);
    }),
    setGlow: (strength) => {
      glow.value = strength;
      for (const [material, evening] of roomGlow) material.emissiveIntensity = roomStrength(evening);
    },
  };
}
