import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";

export type PanelGuardrail = Readonly<{ path: readonly PlanPoint[]; floor: number; bay: number; panel?: FacadeMaterial }>;
const HIGH = 1.07;
const POST = 0.06;
const RAIL = 0.05;
const PANEL = { low: 0.1, high: 0.9, inset: 0.05, thick: 0.015 } as const;

export function addPanelGuardrail(kit: Kit, { path, floor, bay, panel = "clearGlass" }: PanelGuardrail): void {
  path.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(path[index], "guardrail point"), to);
    const bays = Math.max(1, Math.round(frame.width / bay));
    const step = frame.width / bays;
    addBox(kit, frame, "steel", { x: frame.width / 2, width: frame.width, bottom: floor + HIGH - RAIL, top: floor + HIGH, back: -RAIL / 2, front: RAIL / 2 });
    for (let post = 0; post <= bays; post++) addBox(kit, frame, "steel", { x: post * step, width: POST, bottom: floor, top: floor + HIGH - RAIL, back: -POST / 2, front: POST / 2 });
    for (let at = 0; at < bays; at++) addBox(kit, frame, panel, { x: (at + 0.5) * step, width: step - POST - 2 * PANEL.inset, bottom: floor + PANEL.low, top: floor + PANEL.high, back: -PANEL.thick / 2, front: PANEL.thick / 2 });
  });
}
