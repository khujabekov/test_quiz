import { describe, expect, it } from "vitest";
import { LANGS } from "@/lib/i18n/config";
import { DICTS } from "@/lib/i18n/dict";

/** Every leaf of a dictionary as "path → value". */
function leaves(obj: unknown, path = ""): [string, unknown][] {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  }
  return [[path, obj]];
}

describe("translations", () => {
  const reference = new Map(leaves(DICTS.en));

  it.each(LANGS)("%s has every key of en and no empty text", (lang) => {
    const dict = new Map(leaves(DICTS[lang]));
    expect([...dict.keys()].sort()).toEqual([...reference.keys()].sort());
    for (const [key, value] of dict) {
      if (typeof value === "string") expect(value.trim(), key).not.toBe("");
      if (typeof value === "function") expect(typeof reference.get(key), key).toBe("function");
    }
  });
});
