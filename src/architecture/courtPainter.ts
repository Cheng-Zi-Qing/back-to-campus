import type { CourtMark, CourtSize, Spot, Word } from "./courtMarks";

const WORD_FONT = "900 7px Rockwell, 'Roboto Slab', serif";

export function paintCourt(brush: CanvasRenderingContext2D, { long, wide }: CourtSize, { ground, marks, pixelsPerMeter }: Readonly<{ ground: string; marks: readonly CourtMark[]; pixelsPerMeter: number }>): void {
  brush.scale(pixelsPerMeter, pixelsPerMeter);
  brush.fillStyle = ground;
  brush.fillRect(0, 0, long, wide);
  brush.translate(long / 2, wide / 2);
  for (const mark of marks) paintMark(brush, mark);
}

function paintMark(brush: CanvasRenderingContext2D, mark: CourtMark): void {
  brush.fillStyle = mark.ink;
  brush.strokeStyle = mark.ink;
  switch (mark.kind) {
    case "area": return brush.fillRect(mark.along[0], mark.across[0], mark.along[1] - mark.along[0], mark.across[1] - mark.across[0]);
    case "fill":
      trace(brush, mark.outline);
      return brush.fill();
    case "stroke":
      brush.lineWidth = mark.wide;
      brush.lineJoin = "round";
      trace(brush, mark.path);
      return brush.stroke();
    case "word": return paintWord(brush, mark);
  }
}

function trace(brush: CanvasRenderingContext2D, path: readonly Spot[]): void {
  brush.beginPath();
  path.forEach(([along, across], index) => (index === 0 ? brush.moveTo(along, across) : brush.lineTo(along, across)));
}

function paintWord(brush: CanvasRenderingContext2D, word: Word): void {
  brush.save();
  brush.translate(...word.at);
  brush.rotate(word.turn);
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  paintFittedWord(brush, word);
  brush.restore();
}

export function paintFittedWord(brush: CanvasRenderingContext2D, { text, size: { wide, high }, slant }: Pick<Word, "text" | "size" | "slant">): void {
  brush.font = WORD_FONT;
  const ink = brush.measureText(text);
  brush.transform(wide / (ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight), 0, -slant, high / (ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent), 0, 0);
  brush.fillText(text, (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2, (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2);
}
