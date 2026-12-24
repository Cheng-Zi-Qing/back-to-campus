import { InvariantError } from "../invariant";

const SHOWN_MS = 2600;

type Caption = Readonly<{ school: string; place: string; takenAt: Date }>;
type Studio = Readonly<{ canvas: HTMLCanvasElement; print: HTMLElement; draw: () => void; caption: () => Caption }>;

const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const twoDigits = (part: number): string => String(part).padStart(2, "0");

export function photoName({ school, place, takenAt }: Caption): string {
  const day = [takenAt.getFullYear(), takenAt.getMonth() + 1, takenAt.getDate()].map(twoDigits).join("-");
  const time = [takenAt.getHours(), takenAt.getMinutes(), takenAt.getSeconds()].map(twoDigits).join("-");
  return `${[slug(school), slug(place), day, time].filter((part) => part !== "").join("_")}.png`;
}

export function createCamera({ canvas, print, draw, caption }: Studio): () => Promise<void> {
  let hiding: ReturnType<typeof setTimeout> | undefined;
  let address: string | undefined;
  return async () => {
    const taken = caption();
    draw();
    const picture = await pictureOf(canvas);
    if (address !== undefined) URL.revokeObjectURL(address);
    address = URL.createObjectURL(picture);
    save(address, photoName(taken));
    const image = new Image();
    image.alt = "";
    image.src = address;
    const label = document.createElement("span");
    label.textContent = taken.place === "" ? taken.school : taken.place;
    print.replaceChildren(image, label);
    print.dataset["shown"] = "yes";
    clearTimeout(hiding);
    hiding = setTimeout(() => { delete print.dataset["shown"]; }, SHOWN_MS);
  };
}

const pictureOf = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob === null ? reject(new InvariantError("The view could not be turned into a picture")) : resolve(blob)), "image/png");
});

function save(address: string, name: string): void {
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  link.click();
}
