import { describe, expect, it } from "vitest";
import { guessedSides } from "./photoSides.mjs";

describe("sides that need a photo", () => {
  it("counts guessed parts per side and leaves finished sides out", () => {
    const checklist = "# Hall\n## 东面\n| 门 | L1 | 推测 | 要照片 |\n| 窗 | L1 | 推测 |  |\n## 南面\n| 门 | P1 | 已做 |  |\n## 屋顶\n| 烟囱 | L1 | 推测 |  |\n";
    expect(guessedSides(checklist)).toEqual([{ side: "east", parts: 2 }]);
  });
});
