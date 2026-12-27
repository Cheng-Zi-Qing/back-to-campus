type Sun = { intensity: number };

export function createSunSwitch(sun: Sun): (share: number) => void {
  let full = sun.intensity;
  let shown = sun.intensity;
  return (share) => {
    if (sun.intensity !== shown) full = sun.intensity;
    shown = full * share;
    sun.intensity = shown;
  };
}
