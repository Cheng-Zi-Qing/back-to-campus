import type { Crowd } from "../architecture/crowd";
import type { Random } from "../random";
import type { CampusSound } from "../sound/campusSound";
import type { Viewpoint } from "../walk/viewpoint";
import { cheerAt, crowdAt } from "./dream";
import type { Opening } from "./opening";

type Stage = Readonly<{ crowd: Crowd | undefined; sound: CampusSound; viewpoint: Pick<Viewpoint, "lookFromEyes">; random: Random }>;

export function createDreaming({ crowd, sound, viewpoint, random }: Stage): (opening: Opening, seconds: number) => void {
  let isCrowdHere = crowd !== undefined;
  return (opening, seconds) => {
    viewpoint.lookFromEyes(opening.advance(seconds));
    if (crowd === undefined || !isCrowdHere) return;
    const clock = opening.isPlaying() ? opening.clock() : Number.POSITIVE_INFINITY;
    crowd.show({ seconds: clock, presence: crowdAt(clock) });
    sound.cheer(cheerAt(clock), random);
    isCrowdHere = opening.isPlaying();
    if (!isCrowdHere) crowd.leave();
  };
}
