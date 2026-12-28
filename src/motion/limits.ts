export const GRAVITY = 9.81;
export const FOOT = { walk: 1.9, start: 9, stop: 12, air: 2.5, jump: 2.95, fastestFall: 40, stepUp: 0.35, keepsToGround: 0.4, uphillCost: 0.6, downhillCare: 0.45, slowestShare: 0.35, wadingShare: 0.3 } as const;
export const BOARD = {
  fastestKick: 13, fastest: 18, kickPush: 17, kickSeconds: 0.68, kickShare: 0.46, rolling: 0.22, onGrass: 3.4, air: 0.011, grassDrag: 0.03, brake: 5.5, grip: 9, turnRate: 4, gravity: GRAVITY,
  carve: 0.7, hopsUp: 0.2, hopsFrom: 3, keepsToGround: 0.12,
} as const;
export const FOOT_BRAKE = { toWalkOn: 0.8, letGo: 1.2, rollingOut: 0.15, intoTurn: 0.7 } as const;
export const TURN = { withoutKick: 0.5, braked: 1.2, brakedFrom: 4, kicksBelow: 2 } as const;
export const HAWK = { speed: 9, fastSpeed: 45, push: 11, boost: 20, settle: 3.2, lift: 4.2, gravity: GRAVITY, air: 0.31 } as const;
export const HAWK_ROOM = { chest: 1.15, folded: 0.7, least: 0.12, pushedOut: 2.5 } as const;
export const CHANGE = {
  settledAfter: 0.25, airborneAfter: 0.12,
  stepsOffBelow: 2.5, standsBelow: 0.3, tooSteepToKick: 0.1, asSlowAsWalking: 1.7, tooSteepToGetOn: 0.05,
  bumpThrowsOff: 4, landingThrowsOff: 6, stairsRise: 0.28, rampSlope: 0.12,
  boardFloods: 0.1, floatsFrom: 0.6, wadesBelow: 0.5,
  landsRollingFrom: 3, landsAtMost: 13,
} as const;
