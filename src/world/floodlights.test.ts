import { BoxGeometry, Group, Mesh, MeshStandardMaterial, SpotLight, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createFloodlights, FLOOD_LAMP } from "./floodlights";

const BANK = { from: { x: -40, y: 45, z: 0 }, toward: { x: 0, y: 0, z: 0 }, reach: 150 } as const;
const spotsOf = (group: Group): SpotLight[] => group.children.filter((child) => child instanceof SpotLight);

describe("floodlights", () => {
  it("shine from the lamps toward the field and end at their reach", () => {
    const { group } = createFloodlights([BANK]);
    group.updateMatrixWorld(true);
    const [spot] = spotsOf(group);
    expect(spot?.getWorldPosition(new Vector3()).toArray()).toEqual([-40, 45, 0]);
    expect(spot?.target.getWorldPosition(new Vector3()).toArray()).toEqual([0, 0, 0]);
    expect(spot?.distance).toBe(150);
  });

  it("are dark by day and lit in the evening, lamps and light together", () => {
    const { group, addLamps, setGlow } = createFloodlights([BANK]);
    const lamp = new MeshStandardMaterial({ name: FLOOD_LAMP, emissive: 0xffffff });
    addLamps(new Group().add(new Mesh(new BoxGeometry(), lamp)));
    const seen = (): number[] => [lamp.emissiveIntensity, ...spotsOf(group).map(({ intensity }) => intensity)];
    expect(seen()).toEqual([0, 0]);
    setGlow(1);
    expect(seen().every((strength) => strength > 0)).toBe(true);
    setGlow(0);
    expect(seen()).toEqual([0, 0]);
  });

  it("leave the lamps dark in a school that asked for no floodlights", () => {
    const { addLamps, setGlow } = createFloodlights([]);
    const lamp = new MeshStandardMaterial({ name: FLOOD_LAMP });
    addLamps(new Mesh(new BoxGeometry(), lamp));
    setGlow(1);
    expect(lamp.emissiveIntensity).toBe(0);
  });

  it("light lamps that are built after nightfall", () => {
    const { addLamps, setGlow } = createFloodlights([BANK]);
    setGlow(1);
    const lamp = new MeshStandardMaterial({ name: FLOOD_LAMP });
    addLamps(new Mesh(new BoxGeometry(), lamp));
    expect(lamp.emissiveIntensity).toBeGreaterThan(0);
  });
});
