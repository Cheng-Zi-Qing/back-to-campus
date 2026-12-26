import type { WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { savedWithout } from "./frame";

function slowPicture(costs: Readonly<{ rest: number; bloom: number }>, disturbance: (picture: number) => number) {
  let clock = 0;
  let pictures = 0;
  let isBloomOn = true;
  const card = { readPixels: () => undefined };
  const renderer = { getContext: () => card } as unknown as WebGLRenderer;
  const draw = (): void => {
    pictures += 1;
    clock += costs.rest + (isBloomOn ? costs.bloom : 0) + disturbance(pictures);
  };
  const leaveOut = (): (() => void) => {
    isBloomOn = false;
    return () => { isBloomOn = true; };
  };
  return { renderer, stage: { draw, leaveOut, now: () => clock }, isBloomOn: () => isBloomOn };
}

describe("what one effect costs", () => {
  it("is the time saved when it is left out, and it is put back afterwards", () => {
    const { renderer, stage, isBloomOn } = slowPicture({ rest: 40, bloom: 6 }, () => 0);
    expect(savedWithout(renderer, stage, 5)).toEqual({ whole: 46, saved: 6 });
    expect(isBloomOn()).toBe(true);
  });

  it("is not moved by a computer that becomes busier, nor by one long pause", () => {
    const { renderer, stage } = slowPicture({ rest: 40, bloom: 6 }, (picture) => picture * 0.01 + (picture === 8 ? 500 : 0));
    expect(savedWithout(renderer, stage, 5).saved).toBeCloseTo(6, 1);
  });
});
