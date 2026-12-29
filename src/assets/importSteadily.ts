const PAUSES_MS = [500, 2_000, 6_000] as const;

type Wait = (milliseconds: number) => Promise<void>;
const forReal: Wait = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

export async function importSteadily<Module>(load: () => Promise<Module>, wait: Wait = forReal): Promise<Module> {
  for (const pause of PAUSES_MS) {
    try {
      return await load();
    } catch {
      await wait(pause);
    }
  }
  return load();
}
