/** The function a crash happened in, from "ShopScreen (index.bundle:4021:31)" or "load@app.js". Null when it isn't named. */
export function functionName(culprit: string | null): string | null {
  const match = /^(?:at\s+)?(?:async\s+)?([^\s(@]+)\s*[(@]/.exec(culprit ?? "");
  // Rust paths and nested objects get long; the end is the part that names the function.
  const name = match?.[1]?.split("::").at(-1)?.split(".").slice(-2).join(".");
  return name && name !== "?" && !name.includes("anonymous") ? name : null;
}

/** How an issue is named everywhere: what went wrong and where, e.g. "TypeError in loadInventory". */
export function issueTitle(issue: { type: string; culprit: string | null }): string {
  const where = functionName(issue.culprit);
  return where ? `${issue.type} in ${where}` : issue.type;
}
