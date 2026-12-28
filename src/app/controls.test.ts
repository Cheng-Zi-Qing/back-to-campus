import { describe, expect, it, vi } from "vitest";
import { createControls } from "./controls";

const key = (type: string, code: string, more: object = {}): Event => Object.assign(new Event(type, { cancelable: true }), { code, repeat: false, metaKey: false, ctrlKey: false, ...more });
const drag = (movementX: number, movementY: number, buttons = 1): Event => Object.assign(new Event("pointermove"), { buttons, movementX, movementY });

function set(isBusy = false) {
  const [page, stage] = [new EventTarget(), new EventTarget()];
  const press = { atlas: vi.fn(), language: vi.fn(), look: vi.fn(), photo: vi.fn(), sound: vi.fn(), time: vi.fn(), view: vi.fn() };
  return { page, stage, press, controls: createControls({ page, stage, isBusy: () => isBusy }, press) };
}

describe("the controls", () => {
  it("walk while a key is held and stop when it is let go", () => {
    const { page, controls } = set();
    page.dispatchEvent(key("keydown", "KeyW"));
    page.dispatchEvent(key("keydown", "ShiftLeft"));
    expect(controls.steer(0.1)).toMatchObject({ forward: 1, right: 0, up: 0, isRunning: true, seconds: 0.1 });
    page.dispatchEvent(key("keyup", "KeyW"));
    expect(controls.steer(0.1).forward).toBe(0);
  });

  it("let go of everything when the window loses the keyboard", () => {
    const { page, controls } = set();
    page.dispatchEvent(key("keydown", "KeyD"));
    page.dispatchEvent(new Event("blur"));
    expect(controls.steer(0.1).right).toBe(0);
  });

  it.each([
    ["the command key swallowed the release", key("keyup", "MetaLeft")],
    ["a menu opened over the page", new Event("contextmenu")],
  ])("let go of everything when %s", (_, event) => {
    const { page, controls } = set();
    page.dispatchEvent(key("keydown", "KeyW"));
    page.dispatchEvent(event);
    expect(controls.steer(0.1).forward).toBe(0);
  });

  it("notice that the fast key is up even when its release got lost", () => {
    const { page, controls } = set();
    page.dispatchEvent(key("keydown", "ShiftLeft", { shiftKey: true }));
    page.dispatchEvent(key("keydown", "KeyW", { shiftKey: true }));
    expect(controls.steer(0.1).isRunning).toBe(true);
    page.dispatchEvent(key("keydown", "KeyW", { shiftKey: false, repeat: true }));
    expect(controls.steer(0.1).isRunning).toBe(false);
  });

  it("turn after the step, so that one walks where one was looking", () => {
    const { page, controls } = set();
    page.dispatchEvent(key("keydown", "ArrowLeft"));
    expect(controls.steer(0.5).heading).toBe(0);
    expect(controls.gaze().heading).toBeCloseTo(0.8);
  });

  it("look around by dragging only, and never over the top", () => {
    const { stage, controls } = set();
    stage.dispatchEvent(drag(100, 0, 0));
    expect(controls.gaze()).toEqual({ heading: 0, pitch: 0 });
    stage.dispatchEvent(drag(100, 100_000));
    expect(controls.gaze().heading).toBeCloseTo(0.32);
    expect(controls.gaze().pitch).toBeLessThan(Math.PI / 2);
  });

  it("press each button once, however long its key is held", () => {
    const { page, press } = set();
    page.dispatchEvent(key("keydown", "KeyT"));
    page.dispatchEvent(key("keydown", "KeyT", { repeat: true }));
    expect(press.time).toHaveBeenCalledTimes(1);
  });

  it("leave shortcuts of the browser alone, and everything while the map is open", () => {
    const { page, press } = set();
    page.dispatchEvent(key("keydown", "KeyL", { metaKey: true }));
    expect(press.language).not.toHaveBeenCalled();
    const open = set(true);
    open.page.dispatchEvent(key("keydown", "KeyL"));
    open.page.dispatchEvent(key("keydown", "KeyW"));
    expect(open.press.language).not.toHaveBeenCalled();
    expect(open.controls.steer(0.1).forward).toBe(0);
  });
});
