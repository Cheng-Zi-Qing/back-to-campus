import { describe, expect, it } from "vitest";
import { shopNameOf } from "./shopNames";

describe("shop names", () => {
  it("keep the name a passer-by would read", () => {
    expect(shopNameOf("Sports Column")).toBe("Sports Column");
    expect(shopNameOf("Hotel Chauncey Iowa City, Tapestry Collection by Hilton")).toBe("Hotel Chauncey Iowa City");
  });

  it("leave out names that belong to the building and not to a shop", () => {
    expect(shopNameOf("Paul–Helen Building")).toBeNull();
    expect(shopNameOf(null)).toBeNull();
  });
});
