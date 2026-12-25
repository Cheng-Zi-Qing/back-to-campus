import { Group, Mesh, MeshStandardMaterial, SpotLight } from "three";
import type { Object3D } from "three";

type Place = Readonly<{ x: number; y: number; z: number }>;
export type FloodBank = Readonly<{ from: Place; toward: Place; reach: number }>;
export type Floodlights = Readonly<{ group: Group; addLamps: (part: Object3D) => void; setGlow: (strength: number) => void }>;

export const FLOOD_LAMP = "flood lamp";
const COLOR = 0xf4f6ff;
const CONE = { angle: 1.08, penumbra: 0.55, decay: 1 } as const;
const STRENGTH = 260;
const LAMP_STRENGTH = 9;

export function createFloodlights(banks: readonly FloodBank[]): Floodlights {
  const group = new Group();
  const spots = banks.map(({ from, toward, reach }) => {
    const spot = new SpotLight(COLOR, 0, reach, CONE.angle, CONE.penumbra, CONE.decay);
    spot.position.set(from.x, from.y, from.z);
    spot.target.position.set(toward.x, toward.y, toward.z);
    group.add(spot, spot.target);
    return spot;
  });
  const lamps = new Set<MeshStandardMaterial>();
  let glow = 0;
  const shine = (lamp: MeshStandardMaterial): void => { lamp.emissiveIntensity = banks.length === 0 ? 0 : glow * LAMP_STRENGTH; };
  return {
    group,
    addLamps: (part) => part.traverse((node) => {
      if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial) || node.material.name !== FLOOD_LAMP) return;
      lamps.add(node.material);
      shine(node.material);
    }),
    setGlow: (strength) => {
      glow = strength;
      for (const spot of spots) spot.intensity = strength * STRENGTH;
      lamps.forEach(shine);
    },
  };
}
