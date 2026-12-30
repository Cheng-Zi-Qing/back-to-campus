import type { FacadeMaterial, Kit } from "./facade";
import { gabledWallGeometry } from "./gabledWall";
import type { RoundOpening } from "./gabledWall";
import { addHouseDoor } from "./houseDoor";
import type { HouseDoor } from "./houseDoor";
import { addHouseWindow, addWindowTrim, HOUSE_REVEAL } from "./houseWindow";
import type { HouseWindow, WindowTrim } from "./houseWindow";
import { placedIn } from "./parts";
import type { FacadeFrame, Opening } from "./parts";
import { alongFace, frameOn } from "./planFace";
import type { FaceSpan, PlanFace } from "./planFace";

export type WindowStyle = Readonly<{ door?: Omit<HouseDoor, "opening">; window?: Omit<HouseWindow, "opening">; trim?: Omit<WindowTrim, "opening"> }>;
export type HouseOpening = FaceSpan & Readonly<{ style: WindowStyle }>;
export type RoundSpot = Readonly<{ along: number; y: number; radius: number }>;
export type HouseWall = Readonly<{ face: PlanFace; from: number; to: number; foot: number; top: number | ((along: number) => number); bends?: readonly number[]; material: FacadeMaterial; openings?: readonly HouseOpening[]; rounds?: readonly RoundSpot[]; reveal?: number }>;

export function addStyledOpening(kit: Kit, frame: FacadeFrame, opening: Opening, { door, window, trim }: WindowStyle): void {
  if (door !== undefined) addHouseDoor(kit, frame, { ...door, opening });
  if (window !== undefined) addHouseWindow(kit, frame, { ...window, opening });
  if (trim !== undefined) addWindowTrim(kit, frame, { ...trim, opening });
}

export function addHouseWall(kit: Kit, { face, from, to, foot, top, bends = [], material, openings = [], rounds = [], reveal = HOUSE_REVEAL }: HouseWall): void {
  const frame = frameOn(face);
  const left = Math.min(alongFace(face, from), alongFace(face, to));
  const heightAt = typeof top === "number" ? () => top : top;
  const profile = [from, ...bends, to].map((along) => [alongFace(face, along) - left, heightAt(along)] as const).toSorted(([one], [other]) => one - other);
  const spanned = openings.map(({ style, ...span }) => ({ style, opening: { x: alongFace(face, (span.from + span.to) / 2), bottom: span.bottom, width: span.to - span.from, height: span.top - span.bottom } }));
  const holes = spanned.map(({ opening }) => ({ ...opening, x: opening.x - left }));
  const roundHoles: readonly RoundOpening[] = rounds.map(({ along, y, radius }) => ({ x: alongFace(face, along) - left, y, radius }));
  kit.add(material, gabledWallGeometry({ profile, foot, reveal, openings: holes, rounds: roundHoles }), placedIn(frame, left, 0, 0));
  for (const { opening, style } of spanned) addStyledOpening(kit, frame, opening, style);
}
