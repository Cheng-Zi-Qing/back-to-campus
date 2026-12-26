import type { CampusSound } from "../sound/campusSound";
import { translatePage } from "./language";
import type { Speaker } from "./language";
import { onPress } from "./pageElements";

export function createSoundButton(button: HTMLElement, { sound, speaker }: Readonly<{ sound: CampusSound; speaker: Speaker }>): () => void {
  const show = (): void => {
    button.dataset["muted"] = sound.isMuted() ? "yes" : "no";
    button.dataset["sayLabel"] = sound.isMuted() ? "soundOn" : "soundOff";
    translatePage(document, speaker);
  };
  const toggle = (): void => {
    sound.toggle();
    show();
  };
  show();
  onPress(button, toggle);
  for (const gesture of ["pointerup", "keydown"] as const) window.addEventListener(gesture, ({ target }) => { if (!(target instanceof Node && button.contains(target))) sound.wake(); });
  document.addEventListener("visibilitychange", () => (document.hidden ? sound.pause() : sound.wake()));
  return toggle;
}
