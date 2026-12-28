import { Group, MathUtils, Vector3 } from "three";
import type { DirectionalLight } from "three";
import { castFigure } from "../atmosphere/figureShade";
import type { Limb } from "../atmosphere/figureShade";
import { createBody } from "./body";
import type { Clothes, FigureBody } from "./body";
import { createMovement } from "./movement";
import type { GroundUnder, Moment, Stance } from "./movement";
import type { Bird } from "./bird";
import { createRedTail } from "./redTail";
import { createPlumes } from "./plumes";
import { turnBy } from "./poses";
import { createBoard, DECK } from "./skateboard";
import { SIDES } from "./skeleton";
import type { Bone } from "./skeleton";
import { createSoaring } from "./soar";

export type Figure = Readonly<{ group: Group; follow: (moment: Moment, sun: DirectionalLight) => Readonly<{ press: number }> }>;

const DROPS_FROM = 0.16;
const GONE = 0.02;
const CHEST_HIGH = 1.15;
const BECOMES = { swapsAt: 0.45, birdWhole: 0.92 } as const;
const SPIN = Math.PI;
const BONES_THAT_SHADE: readonly (readonly [Bone, Bone, number])[] = [
  ["hips", "chest", 0.135], ["chest", "neck", 0.125], ["neck", "head", 0.06],
  ...SIDES.flatMap((side): (readonly [Bone, Bone, number])[] => [[`${side}Arm`, `${side}Forearm`, 0.055], [`${side}Forearm`, `${side}Hand`, 0.046], [`${side}Thigh`, `${side}Shin`, 0.082], [`${side}Shin`, `${side}Foot`, 0.063]]),
];

export function createFigure(groundUnder: GroundUnder, { clothes, body = createBody(clothes), bird = createRedTail() }: Readonly<{ clothes?: Clothes; body?: FigureBody; bird?: Bird }> = {}): Figure {
  const [board, plumes] = [createBoard(), createPlumes()];
  const person = new Group().add(body.mesh, board.group);
  [person.name, bird.group.name] = ["person", "bird"];
  const group = new Group().add(person, bird.group, plumes.mesh);
  const soar = createSoaring();
  let flownBefore = 0;
  const move = createMovement(groundUnder);
  const placeOf = (bone: Bone): Vector3 => new Vector3().setFromMatrixPosition(body.bones[bone].matrixWorld);

  function placeBoard({ riding, deckRoll, wheelRoll }: Stance): void {
    const eased = MathUtils.smootherstep(riding, 0, 1);
    board.group.visible = riding > GONE;
    board.group.scale.setScalar(Math.max(GONE, eased));
    board.group.position.set(0, (1 - eased) * DROPS_FROM, 0);
    board.deck.quaternion.copy(turnBy(0, 0, deckRoll));
    board.wheels.quaternion.copy(turnBy(0, 0, wheelRoll));
  }

  function limbs(): readonly Limb[] {
    const flesh = BONES_THAT_SHADE.map(([from, to, radius]): Limb => ({ from: placeOf(from), to: placeOf(to), radius }));
    const inHead = (y: number, z: number): Vector3 => new Vector3(0, y, z).applyMatrix4(body.bones.head.matrixWorld);
    const feet = SIDES.map((side): Limb => {
      const at = (y: number, z: number): Vector3 => new Vector3(0, y, z).applyMatrix4(body.bones[`${side}Foot`].matrixWorld);
      return { from: at(-0.045, 0.05), to: at(-0.05, -0.13), radius: 0.038 };
    });
    const planks = [-0.06, 0.06].map((x): Limb => {
      const at = (z: number): Vector3 => new Vector3(x, DECK.top - 0.02, z).applyMatrix4(board.deck.matrixWorld);
      return { from: at(-0.35), to: at(0.35), radius: 0.042 };
    });
    return [...flesh, { from: inHead(0.055, 0), to: inHead(0.11, 0.004), radius: 0.092 }, ...feet, ...(board.group.visible ? planks : [])];
  }

  function becomeBird({ motion, spot, heading, seconds, room }: Moment, { flying, place, turn }: Stance): number {
    const [left, grown] = [1 - MathUtils.smoothstep(flying, 0, BECOMES.swapsAt), MathUtils.smoothstep(flying, BECOMES.swapsAt, BECOMES.birdWhole)];
    const soaring = soar({ velocity: motion.velocity, thrust: motion.thrust, heading, seconds, ...(room === undefined ? {} : { room }) });
    const chest = new Vector3(spot.x, spot.y + CHEST_HIGH, spot.z);
    person.visible = left > GONE;
    person.scale.setScalar(Math.max(GONE, left));
    person.quaternion.copy(turn).multiply(turnBy(0, (1 - left) * SPIN, 0));
    person.position.copy(place).lerp(chest, 1 - left);
    bird.group.visible = grown > GONE;
    bird.group.scale.setScalar(Math.max(GONE, grown));
    bird.group.position.copy(chest).add(new Vector3(0, soaring.bob, 0));
    bird.group.quaternion.copy(turnBy(soaring.pitch, heading + (1 - grown) * SPIN, soaring.bank));
    bird.take(soaring);
    if ((flownBefore < BECOMES.swapsAt) !== (flying < BECOMES.swapsAt)) plumes.burst(chest);
    flownBefore = flying;
    plumes.advance(seconds);
    return soaring.press * flying;
  }

  return {
    group,
    follow: (moment, sun) => {
      const stance = move(moment);
      body.take(stance.pose);
      const press = becomeBird(moment, stance);
      placeBoard(stance);
      group.updateMatrixWorld(true);
      castFigure(bird.group.visible && !person.visible ? bird.limbs() : limbs(), sun);
      return { press };
    },
  };
}
