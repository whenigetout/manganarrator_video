import React, { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

export function StoryCopyButton({ text, label }) {
  const [status, setStatus] = useState("");
  const timeout = useRef(null);
  useEffect(() => {
    setStatus("");
    return () => clearTimeout(timeout.current);
  }, [text]);

  async function copy() {
    clearTimeout(timeout.current);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
      timeout.current = setTimeout(() => setStatus(""), 2000);
    } catch {
      setStatus("Clipboard unavailable. Select the text to copy it.");
    }
  }

  return (
    <span className="story-copy">
      <button type="button" disabled={!text?.trim()} onClick={copy}>
        <Copy size={14} aria-hidden="true" /> {label}
      </button>
      <span aria-live="polite">{status}</span>
    </span>
  );
}
