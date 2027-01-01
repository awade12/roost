import type { SignupRow } from "./manage.ts";

/**
 * Spreadsheets run a cell that starts with = + - @ (or a tab or line break before one) as a
 * formula, and anyone can sign up with such an email. A leading ' makes it plain text.
 */
export function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

const HEADER = ["email", "phone", "other_games", "signed_up_at", "confirmed_at", "invited_at"];

export function signupsCsv(rows: SignupRow[]): string {
  const time = (d: Date | null) => d?.toISOString() ?? "";
  const lines = rows.map((r) => [r.email, r.phone ?? "", r.otherGames ? "yes" : "no", time(r.createdAt), time(r.confirmedAt), time(r.invitedAt)]);
  return [HEADER, ...lines].map((cells) => `${cells.map(csvCell).join(",")}\r\n`).join("");
}
