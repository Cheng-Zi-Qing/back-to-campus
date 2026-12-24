export class InvariantError extends Error {
  override readonly name = "InvariantError";
}

export function requirePresent<Value>(value: Value | null | undefined, description: string): Value {
  if (value === null || value === undefined) throw new InvariantError(`Missing ${description}`);
  return value;
}
