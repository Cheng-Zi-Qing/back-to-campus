export type Urgency = "high" | "low" | "auto";
type Send = (url: string, options: { signal: AbortSignal; priority?: Urgency }) => Promise<Response>;
type Patience = Readonly<{ send?: Send; stallMs?: number; urgency?: Urgency }>;

const STALL_MS = 20_000;
const TRIES = 3;

export async function fetchSteadily(url: string, { send = (address, options) => fetch(address, options), stallMs = STALL_MS, urgency = "auto" }: Patience = {}): Promise<Response> {
  const failures: unknown[] = [];
  while (failures.length < TRIES) {
    try {
      return await fetchOnce(url, { send, stallMs, urgency });
    } catch (failure) {
      failures.push(failure);
    }
  }
  throw new Error(`${url} did not arrive in ${TRIES} tries`, { cause: failures.at(-1) });
}

async function fetchOnce(url: string, { send, stallMs, urgency }: Required<Patience>): Promise<Response> {
  const stop = new AbortController();
  const whileMoving = async <Result>(step: Promise<Result>): Promise<Result> => {
    const timer = setTimeout(() => stop.abort(), stallMs);
    return step.finally(() => clearTimeout(timer));
  };
  const response = await whileMoving(send(url, { signal: stop.signal, priority: urgency }));
  const reader = response.body?.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  for (let part = await whileMoving(reader?.read() ?? NOTHING); !part.done; part = await whileMoving(reader?.read() ?? NOTHING)) {
    chunks.push(part.value);
  }
  return new Response(new Blob(chunks), { status: response.status, headers: { "content-type": response.headers.get("content-type") ?? "application/octet-stream" } });
}

const NOTHING = Promise.resolve({ done: true, value: undefined } as const);
