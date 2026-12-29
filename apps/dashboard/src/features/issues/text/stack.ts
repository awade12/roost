export type StackLine = { fn: string; at: string };
export type ParsedStack = {
  /** Text above the first function that the page's title and message don't already say. */
  intro: string[];
  lines: StackLine[];
};

const UNNAMED = "(unnamed)";
const NAMED_FRAME = /^at\s+(?:async\s+)?(.+?)\s+\((.+)\)$/; // at load (app.js:1:2), at game::tick (ai.rs:9)
const PLACE = /^at\s+(?:async\s+)?(\S+:\d+)$/; // at app.js:1:2
const SAFARI = /^([^@\s]*)@(\S+)$/; // load@app.js:1:2
const RUST = /^\d+:\s+(?:0x[0-9a-f]+\s+-\s+)?(\S.*)$/; // 4: game::run, its place on the next line

function parseLine(line: string): StackLine | null {
  const named = NAMED_FRAME.exec(line) ?? SAFARI.exec(line);
  if (named) return { fn: named[1] || UNNAMED, at: named[2] ?? "" };
  const place = PLACE.exec(line);
  if (place) return { fn: UNNAMED, at: place[1] ?? "" };
  const rust = RUST.exec(line);
  return rust ? { fn: rust[1] ?? UNNAMED, at: "" } : null;
}

const plain = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Splits a stack trace into function and place. `heading` is what the page already shows
 * ("TypeError: message"). Returns null when a line can't be read, so the page can show the
 * raw text: a line is never dropped silently.
 */
export function parseStack(stack: string, heading: string): ParsedStack | null {
  const all = stack.split("\n").map((l) => l.trim()).filter(Boolean);
  const first = all.findIndex((l) => parseLine(l) !== null);
  if (first < 0) return null;
  const lines: StackLine[] = [];
  for (const text of all.slice(first)) {
    const line = parseLine(text);
    if (!line) return null;
    const previous = lines.at(-1);
    // Rust prints the place under the function it belongs to.
    if (previous && previous.at === "" && line.fn === UNNAMED) previous.at = line.at;
    else lines.push(line);
  }
  return { intro: all.slice(0, first).filter((l) => !plain(heading).includes(plain(l))), lines };
}
