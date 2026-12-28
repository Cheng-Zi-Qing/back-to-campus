export const breathe = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve); });

export async function inSteps<Made>(steps: readonly (() => Made)[]): Promise<readonly Made[]> {
  const made: Made[] = [];
  for (const step of steps) {
    made.push(step());
    await breathe();
  }
  return made;
}
