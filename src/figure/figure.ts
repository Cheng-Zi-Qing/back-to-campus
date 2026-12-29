import { Group, MathUtils, Vector3 } from "three";
import type { DirectionalLight } from "three";
import { castFigure } from "../atmosphere/figureShade";
import type { Limb } from "../atmosphere/figureShade";
import { createBody } from "./body";
import type { Clothes, FigureBody } from "./body";
import { limbsOf } from "./bodyShade";
import { createMovement } from "./movement";
import type { GroundUnder, Moment, Stance, Walk } from "./movement";
import type { Bird } from "./bird";
import { createRedTail } from "./redTail";
import { createPlumes } from "./plumes";
import { turnBy } from "./poses";
import { createBoard, DECK } from "./skateboard";
import { createSoaring } from "./soar";

export type Figure = Readonly<{ group: Group; follow: (moment: Moment, sun: DirectionalLight) => Readonly<{ press: number }> }>;

const DROPS_FROM = 0.16;
const GONE = 0.02;
const CHEST_HIGH = 1.15;
const BECOMES = { swapsAt: 0.45, birdWhole: 0.92 } as const;
const SPIN = Math.PI;

export function createFigure(groundUnder: GroundUnder, { clothes, body = createBody(clothes), bird = createRedTail(), walk = "recorded" }: Readonly<{ clothes?: Clothes; body?: FigureBody; bird?: Bird; walk?: Walk }> = {}): Figure {
  const [board, plumes] = [createBoard(), createPlumes()];
  const person = new Group().add(body.mesh, board.group);
  [person.name, bird.group.name] = ["person", "bird"];
  const group = new Group().add(person, bird.group, plumes.mesh);
  const soar = createSoaring();
  let flownBefore = 0;
  const move = createMovement(groundUnder, walk);

  function placeBoard({ riding, deckRoll, wheelRoll }: Stance): void {
    const eased = MathUtils.smootherstep(riding, 0, 1);
    board.group.visible = riding > GONE;
    board.group.scale.setScalar(Math.max(GONE, eased));
    board.group.position.set(0, (1 - eased) * DROPS_FROM, 0);
    board.deck.quaternion.copy(turnBy(0, 0, deckRoll));
    board.wheels.quaternion.copy(turnBy(0, 0, wheelRoll));
  }

  function limbs(): readonly Limb[] {
    const planks = [-0.06, 0.06].map((x): Limb => {
      const at = (z: number): Vector3 => new Vector3(x, DECK.top - 0.02, z).applyMatrix4(board.deck.matrixWorld);
      return { from: at(-0.35), to: at(0.35), radius: 0.042 };
    });
    return [...limbsOf(body), ...(board.group.visible ? planks : [])];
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
      body.take(stance.pose, stance.swing);
      const press = becomeBird(moment, stance);
      placeBoard(stance);
      group.updateMatrixWorld(true);
      castFigure(bird.group.visible && !person.visible ? bird.limbs() : limbs(), sun);
      return { press };
    },
  };
}
