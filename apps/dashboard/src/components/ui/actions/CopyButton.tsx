import { useState } from "react";
import { Button } from "./Button.tsx";

/** Copies `text` to the clipboard and confirms for a moment. */
export function CopyButton({ text, label = "Copy", size = "sm", className }: { text: string; label?: string; size?: "sm" | "bar"; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <Button variant="ghost" size={size} className={className} onClick={() => void copy()}>
      {copied ? "Copied" : label}
    </Button>
  );
}
