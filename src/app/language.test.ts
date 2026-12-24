import { describe, expect, it } from "vitest";
import page from "../../map.html?raw";
import front from "../../index.html?raw";
import { createSpeaker, WORDS } from "./language";
import type { Memory } from "./language";

const CHINESE = /[\u4e00-\u9fff]/;

function memoryOf(first: string | null): Memory & { kept: () => string | null } {
  let kept = first;
  return { getItem: () => kept, setItem: (_, value) => { kept = value; }, kept: () => kept };
}

describe("the language of the page", () => {
  it("is English for a first visitor", () => {
    expect(createSpeaker(memoryOf(null)).say("walk")).toBe("Walk");
  });

  it("is the one chosen last time", () => {
    expect(createSpeaker(memoryOf("zh")).say("walk")).toBe("走");
  });

  it("falls back to English when the remembered value means nothing", () => {
    expect(createSpeaker(memoryOf("klingon")).language()).toBe("en");
  });

  it("switches back and forth, remembers, and tells the page", () => {
    const memory = memoryOf(null);
    const speaker = createSpeaker(memory);
    const heard: string[] = [];
    speaker.onChange(() => heard.push(speaker.say("day")));
    speaker.toggle();
    expect(memory.kept()).toBe("zh");
    speaker.toggle();
    expect(memory.kept()).toBe("en");
    expect(heard).toEqual(["白天 / 晚霞", "Day / sunset"]);
  });

  it("offers the other language in that language", () => {
    expect(createSpeaker(memoryOf("en")).say("otherLanguage")).toBe("中文");
    expect(createSpeaker(memoryOf("zh")).say("otherLanguage")).toBe("English");
  });

  it("has every English phrase free of Chinese", () => {
    const mixed = Object.entries(WORDS).filter(([key, { en }]) => key !== "otherLanguage" && CHINESE.test(en));
    expect(mixed).toEqual([]);
  });

  it("leaves no Chinese in the page itself, except the button that offers it", () => {
    expect(CHINESE.test(page.replace(/>中文</, "><"))).toBe(false);
    expect(CHINESE.test(front)).toBe(false);
  });

  it("knows every phrase the page asks for, and the page shows its English", () => {
    const asked = [...page.matchAll(/data-say="(\w+)"[^>]*>([^<]*)</g)].map(([, key = "", text]) => [key, text]);
    expect(asked.length).toBeGreaterThan(8);
    expect(asked).toEqual(asked.map(([key]) => [key, WORDS[key as keyof typeof WORDS]?.en]));
    const attributes = [...page.matchAll(/data-say-(?:label|placeholder)="(\w+)"/g)].map(([, key = ""]) => key);
    expect(attributes.filter((key) => !(key in WORDS))).toEqual([]);
  });
});
