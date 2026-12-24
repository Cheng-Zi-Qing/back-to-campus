import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { chooseSpecies } from "./chooseSpecies";
import { TREE_RECIPES } from "./recipes";

describe("chooseSpecies", () => {
  it("keeps a species that has been identified", async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => chooseSpecies("ginkgo", createSeededRandom(seed)) === "ginkgo"));
  });

  it("only draws evergreens for an evergreen", async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => ["pine", "spruce"].includes(chooseSpecies("evergreen", createSeededRandom(seed)))));
  });

  it("never invents a ginkgo or an evergreen for an unidentified broadleaf", async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => !["ginkgo", "pine", "spruce"].includes(chooseSpecies("broadleaf", createSeededRandom(seed)))));
  });

  it("offers only species that have a recipe", async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => chooseSpecies("broadleaf", createSeededRandom(seed)) in TREE_RECIPES));
  });
});
