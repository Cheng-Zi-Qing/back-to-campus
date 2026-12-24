export type Position = Readonly<{ x: number; y: number; z: number }>;
export type TrickName = "kickflip" | "heelflip" | "treFlip";
export type BailReason = "unfinishedTrick" | "water";

export type Surface =
  | Readonly<{ kind: "ground"; height: number }>
  | Readonly<{ kind: "water" }>
  | Readonly<{ kind: "solid" }>;
export type Terrain = Readonly<{ surfaceAt: (x: number, z: number) => Surface }>;

export type SkaterInput = Readonly<{
  push: boolean;
  brake: boolean;
  steer: number;
  jumpHeld: boolean;
  trick: TrickName | null;
}>;

export type ActiveTrick = Readonly<{ name: TrickName; elapsedSeconds: number }>;

export type SkaterState = Readonly<{
  mode: "rolling" | "airborne" | "bailed";
  position: Position;
  lastDryPosition: Position;
  heading: number;
  speed: number;
  verticalSpeed: number;
  jumpCharge: number;
  activeTrick: ActiveTrick | null;
  finishedTricks: readonly TrickName[];
  bailReason: BailReason | null;
  bailSecondsLeft: number;
}>;

export type SkaterEvent =
  | Readonly<{ type: "jumped" }>
  | Readonly<{ type: "trickStarted"; trick: TrickName }>
  | Readonly<{ type: "landed"; tricks: readonly TrickName[] }>
  | Readonly<{ type: "bailed"; reason: BailReason }>
  | Readonly<{ type: "recovered" }>;

export type SkaterStep = Readonly<{ state: SkaterState; events: readonly SkaterEvent[] }>;
type StepRequest = Readonly<{ state: SkaterState; input: SkaterInput; dtSeconds: number; terrain: Terrain }>;

export const WATER_SURFACE_Y = -2.2;

export const SKATE_TUNING = {
  pushAcceleration: 7,
  maxPushSpeed: 10,
  rollingFriction: 0.7,
  brakeDeceleration: 9,
  bailDeceleration: 12,
  groundTurnRate: 2.1,
  airTurnRate: 1.2,
  gravity: 22,
  minPopSpeed: 5.5,
  maxPopSpeed: 8.5,
  fullChargeSeconds: 0.45,
  maxStepHeight: 0.35,
  bailSeconds: 1.5,
} as const;

export const TRICK_SECONDS: Readonly<Record<TrickName, number>> = {
  kickflip: 0.42,
  heelflip: 0.42,
  treFlip: 0.58,
};

export function createSkater({ position, heading }: Readonly<{ position: Position; heading: number }>): SkaterState {
  return {
    mode: "rolling",
    position,
    lastDryPosition: position,
    heading,
    speed: 0,
    verticalSpeed: 0,
    jumpCharge: 0,
    activeTrick: null,
    finishedTricks: [],
    bailReason: null,
    bailSecondsLeft: 0,
  };
}

export function stepSkater(request: StepRequest): SkaterStep {
  switch (request.state.mode) {
    case "rolling":
      return stepRolling(request);
    case "airborne":
      return stepAirborne(request);
    case "bailed":
      return stepBailed(request);
  }
}

function stepRolling({ state, input, dtSeconds, terrain }: StepRequest): SkaterStep {
  const speed = nextRollingSpeed(state.speed, input, dtSeconds);
  const heading = state.heading + input.steer * SKATE_TUNING.groundTurnRate * dtSeconds;
  const jumpCharge = input.jumpHeld
    ? Math.min(1, state.jumpCharge + dtSeconds / SKATE_TUNING.fullChargeSeconds)
    : 0;
  const rolled = rollForward({ ...state, speed, heading, jumpCharge }, dtSeconds, terrain);
  const popReleased = state.jumpCharge > 0 && !input.jumpHeld;
  if (!popReleased || rolled.mode !== "rolling") return { state: rolled, events: [] };

  const popRange = SKATE_TUNING.maxPopSpeed - SKATE_TUNING.minPopSpeed;
  const verticalSpeed = SKATE_TUNING.minPopSpeed + state.jumpCharge * popRange;
  return { state: { ...rolled, mode: "airborne", verticalSpeed }, events: [{ type: "jumped" }] };
}

function nextRollingSpeed(speed: number, input: SkaterInput, dtSeconds: number): number {
  const braking = input.brake ? SKATE_TUNING.brakeDeceleration : 0;
  const pushing = input.push ? SKATE_TUNING.pushAcceleration : 0;
  const acceleration = pushing - braking - SKATE_TUNING.rollingFriction;
  return Math.min(SKATE_TUNING.maxPushSpeed, Math.max(0, speed + acceleration * dtSeconds));
}

function rollForward(state: SkaterState, dtSeconds: number, terrain: Terrain): SkaterState {
  const next = positionAhead(state, dtSeconds);
  const surface = terrain.surfaceAt(next.x, next.z);
  if (isBlocked(surface, state.position.y)) return { ...state, speed: 0 };

  const dropsAway =
    surface.kind !== "ground" || state.position.y - surface.height > SKATE_TUNING.maxStepHeight;
  if (dropsAway) return { ...state, mode: "airborne", position: next, verticalSpeed: 0, jumpCharge: 0 };

  const grounded = { ...next, y: surface.height };
  return { ...state, position: grounded, lastDryPosition: grounded };
}

function positionAhead({ position, heading, speed }: SkaterState, dtSeconds: number): Position {
  return {
    x: position.x - Math.sin(heading) * speed * dtSeconds,
    y: position.y,
    z: position.z - Math.cos(heading) * speed * dtSeconds,
  };
}

function isBlocked(surface: Surface, height: number): boolean {
  if (surface.kind === "solid") return true;
  return surface.kind === "ground" && surface.height - height > SKATE_TUNING.maxStepHeight;
}

function stepAirborne({ state, input, dtSeconds, terrain }: StepRequest): SkaterStep {
  const heading = state.heading + input.steer * SKATE_TUNING.airTurnRate * dtSeconds;
  const verticalSpeed = state.verticalSpeed - SKATE_TUNING.gravity * dtSeconds;
  const ahead = positionAhead({ ...state, heading }, dtSeconds);
  const blocked = isBlocked(terrain.surfaceAt(ahead.x, ahead.z), state.position.y);
  const horizontal = blocked ? state.position : ahead;
  const y = state.position.y + verticalSpeed * dtSeconds;
  const flown: SkaterState = {
    ...state,
    ...advanceTrick(state, input, dtSeconds),
    heading,
    verticalSpeed,
    speed: blocked ? 0 : state.speed,
    position: { ...horizontal, y },
  };
  const started: readonly SkaterEvent[] =
    input.trick !== null && state.activeTrick === null ? [{ type: "trickStarted", trick: input.trick }] : [];
  const touchdown = touchDown(flown, terrain);
  return { state: touchdown.state, events: [...started, ...touchdown.events] };
}

function advanceTrick(
  { activeTrick, finishedTricks }: SkaterState,
  input: SkaterInput,
  dtSeconds: number,
): Pick<SkaterState, "activeTrick" | "finishedTricks"> {
  if (activeTrick === null) {
    return { finishedTricks, activeTrick: input.trick && { name: input.trick, elapsedSeconds: 0 } };
  }
  const elapsedSeconds = activeTrick.elapsedSeconds + dtSeconds;
  return elapsedSeconds >= TRICK_SECONDS[activeTrick.name]
    ? { activeTrick: null, finishedTricks: [...finishedTricks, activeTrick.name] }
    : { activeTrick: { ...activeTrick, elapsedSeconds }, finishedTricks };
}

function touchDown(state: SkaterState, terrain: Terrain): SkaterStep {
  const { position } = state;
  const surface = terrain.surfaceAt(position.x, position.z);
  if (surface.kind === "water" && position.y <= WATER_SURFACE_Y) {
    return bail({ ...state, position: { ...position, y: WATER_SURFACE_Y }, speed: 0 }, "water");
  }
  if (surface.kind !== "ground" || position.y > surface.height || state.verticalSpeed > 0) {
    return { state, events: [] };
  }
  const grounded = { ...position, y: surface.height };
  const landed: SkaterState = { ...state, position: grounded, lastDryPosition: grounded, verticalSpeed: 0 };
  if (state.activeTrick !== null) return bail(landed, "unfinishedTrick");
  return {
    state: { ...landed, mode: "rolling", finishedTricks: [] },
    events: [{ type: "landed", tricks: state.finishedTricks }],
  };
}

function bail(state: SkaterState, reason: BailReason): SkaterStep {
  return {
    state: {
      ...state,
      mode: "bailed",
      bailReason: reason,
      bailSecondsLeft: SKATE_TUNING.bailSeconds,
      verticalSpeed: 0,
      activeTrick: null,
      finishedTricks: [],
    },
    events: [{ type: "bailed", reason }],
  };
}

function stepBailed({ state, dtSeconds, terrain }: StepRequest): SkaterStep {
  const bailSecondsLeft = state.bailSecondsLeft - dtSeconds;
  if (bailSecondsLeft <= 0) {
    return {
      state: createSkater({ position: state.lastDryPosition, heading: state.heading }),
      events: [{ type: "recovered" }],
    };
  }
  const speed = Math.max(0, state.speed - SKATE_TUNING.bailDeceleration * dtSeconds);
  const slowed = { ...state, bailSecondsLeft, speed };
  const next = positionAhead(slowed, dtSeconds);
  const surface = terrain.surfaceAt(next.x, next.z);
  const canSlide = surface.kind === "ground" && Math.abs(surface.height - next.y) <= SKATE_TUNING.maxStepHeight;
  if (!canSlide) return { state: { ...slowed, speed: 0 }, events: [] };
  const slid = { ...next, y: surface.height };
  return { state: { ...slowed, position: slid, lastDryPosition: slid }, events: [] };
}
