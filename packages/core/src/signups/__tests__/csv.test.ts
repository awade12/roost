import { describe, expect, it } from "vitest";
import { csvCell } from "../csv.ts";

describe("csvCell", () => {
  it("defuses anything a spreadsheet would run", () => {
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "\r=1", " =1"]) expect(csvCell(bad)).toBe(`"'${bad}"`);
  });
  it("leaves ordinary text alone and escapes quotes", () => {
    expect(csvCell("a+b@example.com")).toBe('"a+b@example.com"');
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("")).toBe('""');
  });
});
