import { clampPitch } from "../walk/flyer";
import type { TravelInput } from "../walk/travel";
import type { Gaze } from "../walk/viewpoint";
import { isKeyOf, KEYS } from "./keys";

const LOOK_SPEED = 0.0032;
const TURN_SPEED = 1.6;
const BUTTONS = ["language", "look", "photo", "sound", "time", "view"] as const;

const SWALLOWS_RELEASES: ReadonlySet<string> = new Set(["MetaLeft", "MetaRight"]);

type Press = Readonly<Record<(typeof BUTTONS)[number] | "atlas", () => void>>;
type Desk = Readonly<{ page: EventTarget; stage: EventTarget; isBusy: () => boolean }>;
export type Controls = Readonly<{ gaze: () => Gaze; face: (gaze: Gaze) => void; steer: (seconds: number) => TravelInput; letGo: () => void }>;

export function createControls({ page, stage, isBusy }: Desk, press: Press): Controls {
  let gaze: Gaze = { heading: 0, pitch: 0 };
  const held = new Set<string>();
  let isTransformAsked = false;
  const letGo = (): void => {
    held.clear();
    isTransformAsked = false;
  };
  const axis = (positive: readonly string[], negative: readonly string[]): number =>
    Number(positive.some((code) => held.has(code))) - Number(negative.some((code) => held.has(code)));

  function pressDown(event: KeyboardEvent): void {
    const { code } = event;
    if (!event.shiftKey && !isKeyOf("run", code)) for (const run of KEYS.run) held.delete(run);
    if (event.metaKey || event.ctrlKey) return;
    if (isKeyOf("atlas", code) && !(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      return press.atlas();
    }
    if (isBusy()) return;
    if (isKeyOf("up", code)) event.preventDefault();
    held.add(code);
    if (event.repeat) return;
    if (isKeyOf("transform", code)) isTransformAsked = true;
    for (const button of BUTTONS) if (isKeyOf(button, code)) press[button]();
  }

  function release({ code, key }: KeyboardEvent): void {
    if (key === "Meta" || SWALLOWS_RELEASES.has(code)) return letGo();
    held.delete(code);
  }

  for (const lost of ["blur", "contextmenu"]) page.addEventListener(lost, letGo);
  page.addEventListener("keyup", (event) => release(event as KeyboardEvent));
  page.addEventListener("keydown", (event) => pressDown(event as KeyboardEvent));
  stage.addEventListener("pointermove", (event) => {
    const { buttons, movementX, movementY } = event as PointerEvent;
    if (buttons === 0) return;
    gaze = { heading: gaze.heading + movementX * LOOK_SPEED, pitch: clampPitch(gaze.pitch + movementY * LOOK_SPEED) };
  });
  return {
    letGo,
    gaze: () => gaze,
    face: (next) => { gaze = next; },
    steer: (seconds) => {
      const input = { ...gaze, forward: axis(KEYS.forward, KEYS.back), right: axis(KEYS.right, KEYS.left), up: axis(KEYS.up, KEYS.down), isRunning: KEYS.run.some((code) => held.has(code)), transforms: isTransformAsked, seconds };
      isTransformAsked = false;
      gaze = { ...gaze, heading: gaze.heading + axis(KEYS.turnLeft, KEYS.turnRight) * seconds * TURN_SPEED };
      return input;
    },
  };
}
