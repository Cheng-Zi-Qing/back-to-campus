import { NeutralToneMapping } from "three";
import type { Group } from "three";
import { dressIn } from "./dressing";
import type { Lighting } from "./lighting";
import { addressInLook, otherLook } from "./look";
import type { Look } from "./look";
import type { LookButton } from "./lookButton";
import type { Picture } from "./picture";
import type { Skies } from "./skies";
import { washInto } from "./wash";

type Pose = Parameters<typeof addressInLook>[2];
type Closet = Readonly<{ button: LookButton; picture: Picture; skies: Skies; lighting: Lighting; trees: Group; plantTrees: (look: Look) => Promise<Group>; pose: () => Pose }>;
export type Wardrobe = Readonly<{ dress: () => Promise<void>; change: () => Promise<void> }>;

export function createWardrobe({ button, picture: { renderer, scene, drawnGrade }, skies, lighting, trees, plantTrees, pose }: Closet): Wardrobe {
  const tones = { real: renderer.toneMapping, drawn: NeutralToneMapping } as const;
  const forests = new Map<Look, Group>([[button.look(), trees]]);
  let isChanging = false;

  async function dress(): Promise<void> {
    const look = button.look();
    renderer.toneMapping = tones[look];
    drawnGrade.enabled = look === "drawn";
    dressIn(look, scene);
    await lighting.again();
  }

  async function wear(next: Look): Promise<void> {
    const planted = forests.get(next) ?? await plantTrees(next);
    forests.set(next, planted);
    scene.add(planted);
    planted.updateMatrixWorld(true);
    for (const [wanted, forest] of forests) forest.visible = wanted === next;
    button.show(next);
    await dress();
  }

  async function change(): Promise<void> {
    if (isChanging) return;
    isChanging = true;
    const next = otherLook(button.look());
    const [wash] = await Promise.all([washInto(next, button.element), skies.prepareDrawn()]);
    await wear(next);
    window.history.replaceState(null, "", addressInLook(window.location.href, next, pose()));
    requestAnimationFrame(() => requestAnimationFrame(wash.lift));
    isChanging = false;
  }

  button.element.addEventListener("click", () => void change());
  return { dress, change };
}
