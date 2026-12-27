export const KEYS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA"],
  right: ["KeyD"],
  turnLeft: ["ArrowLeft"],
  turnRight: ["ArrowRight"],
  run: ["ShiftLeft", "ShiftRight"],
  up: ["Space"],
  down: ["KeyC"],
  transform: ["KeyE"],
  time: ["KeyT"],
  atlas: ["KeyN"],
  language: ["KeyL"],
  look: ["KeyP"],
  photo: ["KeyF"],
  sound: ["KeyV"],
  view: ["KeyB"],
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type Action = keyof typeof KEYS;

export const isKeyOf = (action: Action, code: string): boolean => (KEYS[action] as readonly string[]).includes(code);
