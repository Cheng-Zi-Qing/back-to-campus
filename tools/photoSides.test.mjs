import { describe, expect, it } from "vitest";
import { guessedSides } from "./photoSides.mjs";

describe("sides that need a photo", () => {
  it("counts guessed parts per side and leaves finished sides out", () => {
    const checklist = "# Hall\n## East side\n| Part | Evidence | State | Still missing |\n|---|---|---|---|\n| Door | L1 | guessed | needs a photo |\n| Window | L1 | done | its width is guessed |\n## South side (Main Street)\n| Door | P1 | done | the carving is missing |\n## Roof\n| Chimney | L1 | guessed |  |\n";
    expect(guessedSides(checklist)).toEqual([{ side: "east", parts: 2 }]);
  });
});
