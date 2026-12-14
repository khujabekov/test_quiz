import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/export-results";

describe("csvCell", () => {
  it("quotes plain text and doubles quotes", () => {
    expect(csvCell("Ali")).toBe('"Ali"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it.each(["=HYPERLINK(\"http://x\")", "+1", "-2+3", "@SUM(A1)", "\tx", "\rx"])(
    "defuses formula-looking text %j",
    (v) => {
      expect(csvCell(v).startsWith(`"'`)).toBe(true);
    }
  );

  it("leaves numbers alone", () => {
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell(1000)).toBe('"1000"');
  });
});
