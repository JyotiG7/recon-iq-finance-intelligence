import { useEffect } from "react";

export function useShortcut(combo: string, handler: (e: KeyboardEvent) => void) {
  useEffect(() => {
    const parts = combo.toLowerCase().split("+");
    const key = parts[parts.length - 1];
    const needsMeta = parts.includes("mod");
    const needsShift = parts.includes("shift");
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) {
        if (!needsMeta) return;
      }
      if (needsMeta && !(e.metaKey || e.ctrlKey)) return;
      if (needsShift && !e.shiftKey) return;
      if (e.key.toLowerCase() === key) {
        e.preventDefault();
        handler(e);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [combo, handler]);
}

// Two-key sequence shortcut, e.g. "g d"
export function useSequenceShortcut(seq: [string, string], handler: () => void) {
  useEffect(() => {
    let pending = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (!pending && k === seq[0]) {
        pending = true;
        timer = setTimeout(() => { pending = false; }, 800);
        return;
      }
      if (pending && k === seq[1]) {
        if (timer) clearTimeout(timer);
        pending = false;
        e.preventDefault();
        handler();
      } else if (pending) {
        if (timer) clearTimeout(timer);
        pending = false;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seq, handler]);
}
