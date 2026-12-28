import { BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import man from "./bodies/man.json";
import walkClip from "./clips/walk.json";
import clothClip from "./clips/walkCloth.json";
import { createBody } from "./body";
import { poseStanding } from "./poses";
import { createRecordedWalk } from "./recordedWalk";
import type { Pose } from "./skeleton";
import { CLOTH_FROM, createSwungCloth } from "./swungCloth";

const LEVEL = { left: 0, right: 0 };
const SPEED = walkClip.meters / walkClip.seconds;
const LOOKED_AT_WITHIN_MS = 60_000;
const ARM_FROM = 0.2;
const THIGH = { from: 0.62, to: 0.76 } as const;
const SHOWS_AT_MOST = 0.01;
const POINTS = clothClip.counts.shirt + clothClip.counts.shorts;

function posesOf(speed: number, every: number): readonly Readonly<{ pose: Pose; along: number }>[] {
  const walk = createRecordedWalk();
  return Array.from({ length: walkClip.frames.length }, () => ({ pose: walk({ moved: walkClip.meters / walkClip.frames.length, speed, groundUnder: LEVEL }), along: walk.along() })).filter((_, index) => index % every === 0);
}
const cloth = createSwungCloth(man);
const values = cloth.texture.image.data as unknown as Float32Array;
const awayAt = (point: number): Vector3 => new Vector3().fromArray(values, point * 4);

describe("the clothes in walking", () => {
  it("were made for the body and the walk that are used now", () => {
    expect(clothClip.frames).toBe(walkClip.frames.length);
    expect(clothClip.counts).toEqual({ shirt: man.pieces.shirt.held.length, shorts: man.pieces.shorts.held.length });
  });

  it("move on the upper body too, they are no shell", () => {
    const upper = man.pieces.shirt.held.flatMap((_, point) => { const y = (man.pieces.shirt.places[point * 3 + 1] ?? 0) / man.rounding; return y > 1.15 && y < 1.4 && point % 9 === 0 ? [point] : []; });
    const seen = Array.from({ length: 27 }, (_, step) => { cloth.swing({ along: step * 5, share: 1 }); return upper.map(awayAt); });
    const spans = upper.map((_, slot) => Math.max(...seen.map((row) => row[slot]?.distanceTo(seen[0]?.[slot] ?? new Vector3()) ?? 0))).toSorted((one, other) => one - other);
    expect(spans[Math.floor(spans.length / 2)]).toBeGreaterThan(0.004);
  });

  it("go on without a jump, over the end of the walk too", () => {
    const rowAt = (along: number): readonly Vector3[] => { cloth.swing({ along, share: 1 }); return Array.from({ length: Math.floor(POINTS / 20) }, (_, slot) => awayAt(slot * 20)); };
    const rows = Array.from({ length: clothClip.frames + 1 }, (_, frame) => rowAt(frame % clothClip.frames));
    const jumps = rows.slice(1).map((row, frame) => Math.sqrt(row.reduce((sum, place, slot) => sum + place.distanceToSquared(rows[frame]?.[slot] ?? place), 0) / row.length));
    expect(Math.max(...jumps)).toBeLessThan(0.013);
  });

  it("hang as they were draped when the person stands", () => {
    cloth.swing({ along: 7, share: 1 });
    cloth.swing({ along: 7, share: 0 });
    expect(Math.max(...values.map(Math.abs))).toBe(0);
  });

  it.each([SPEED, 1.9])("let no shorts and no arm through the shirt and no thigh through the shorts at %d m/s", (speed) => {
    const body = createBody();
    const { skeleton } = body.mesh;
    const pointsOf = (piece: "skin" | "shorts" | "shirt") => {
      const { places, held, faces } = man.pieces[piece];
      const flat = Object.values(faces).flat();
      const rest = held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / man.rounding)));
      const shape = new BufferGeometry().setFromPoints(rest).setIndex(flat);
      shape.computeVertexNormals();
      const normals = shape.getAttribute("normal");
      const moved = (index: number, out = 0): Vector3 => {
        const from = (rest[index] ?? new Vector3()).clone().addScaledVector(new Vector3().fromBufferAttribute(normals, index), out);
        if (piece !== "skin") from.add(awayAt(CLOTH_FROM[piece] + index));
        const own = held[index] ?? [];
        return own.reduce((sum, bone, slot) => (slot % 2 === 1 ? sum : sum.addScaledVector(from.clone().applyMatrix4(skeleton.boneInverses[bone] ?? body.mesh.matrixWorld).applyMatrix4(skeleton.bones[bone]?.matrixWorld ?? body.mesh.matrixWorld), (own[slot + 1] ?? 0) / man.sharesOf)), new Vector3());
      };
      return { rest, held, flat, moved };
    };
    const [skin, shorts, shirt] = [pointsOf("skin"), pointsOf("shorts"), pointsOf("shirt")];
    const arms = skin.rest.flatMap(({ x, y }, index) => (skeleton.bones[skin.held[index]?.[0] ?? 0]?.name.endsWith("Arm") === true && y > 1.28 && y < 1.42 && Math.abs(x) > ARM_FROM ? [index] : []));
    const covered = shorts.rest.flatMap(({ y }, index) => (y > 0.87 && index % 2 === 0 ? [index] : []));
    const thighs = skin.rest.flatMap(({ y }, index) => (y > THIGH.from && y < THIGH.to && skeleton.bones[skin.held[index]?.[0] ?? 0]?.name.endsWith("Thigh") === true ? [index] : []));
    expect(Math.min(arms.length, covered.length, thighs.length)).toBeGreaterThan(40);
    const bareIn = ({ pose, along }: Readonly<{ pose: Pose; along: number }>, share: number) => {
      body.take(pose);
      body.mesh.updateMatrixWorld(true);
      cloth.swing({ along, share });
      const sheetOf = (of: typeof skin): Mesh => new Mesh(new BufferGeometry().setFromPoints(of.rest.map((_, index) => of.moved(index))).setIndex(of.flat), new MeshBasicMaterial({ side: DoubleSide }));
      const [sheet, legs] = [sheetOf(shirt), sheetOf(shorts)];
      const isOutside = (index: number): boolean => {
        const from = skin.moved(index);
        return new Raycaster(from, skin.moved(index, 0.1).sub(from).normalize(), 0, 0.35).intersectObject(legs).length === 0;
      };
      const isBare = (of: typeof skin) => (index: number): boolean => {
        const from = of.moved(index);
        const way = of === shorts ? from.clone().sub(body.bones.hips.getWorldPosition(new Vector3())).setY(0) : of.moved(index, 0.1).sub(from);
        return new Raycaster(from, way.normalize(), 0, 0.35).intersectObject(sheet).length === 0;
      };
      return { arms: arms.filter(isBare(skin)), shorts: covered.filter(isBare(shorts)), thighs: thighs.filter(isOutside) };
    };
    const still = bareIn({ pose: poseStanding({ seconds: 0, groundUnder: LEVEL }), along: 0 }, 0);
    const looksOut = { arms: new Set(still.arms), shorts: new Set(still.shorts), thighs: new Set(still.thighs) };
    const shown = posesOf(speed, 9).map((moment) => {
      const bare = bareIn(moment, 1);
      const through = bare.arms.filter((index) => !looksOut.arms.has(index)).length + bare.shorts.filter((index) => !looksOut.shorts.has(index)).length;
      return { above: through / (arms.length + covered.length), thighs: bare.thighs.filter((index) => !looksOut.thighs.has(index)).length / thighs.length };
    });
    expect(Math.max(...shown.map(({ above }) => above))).toBeLessThan(SHOWS_AT_MOST);
    expect(looksOut.thighs.size / thighs.length).toBeLessThan(SHOWS_AT_MOST);
    expect(shown.map((one) => one.thighs).filter((share) => share >= SHOWS_AT_MOST)).toEqual([]);
  });
}, LOOKED_AT_WITHIN_MS);
