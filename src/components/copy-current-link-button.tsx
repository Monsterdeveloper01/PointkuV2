"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyCurrentLinkButton({
  label = "Salin Link Pesanan",
  copiedLabel = "Link Tersalin!",
  path,
}: {
  label?: string;
  copiedLabel?: string;
  path?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url =
      typeof window !== "undefined"
        ? path
          ? `${window.location.origin}${path}`
          : window.location.href
        : "";
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older webviews
      try {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
    }
  }

  return (
    <Button
      type="button"
      variant={copied ? "default" : "outline"}
      size="sm"
      onClick={handleCopy}
      className={
        copied
          ? "w-full gap-2 bg-emerald-600 text-white hover:bg-emerald-600"
          : "w-full gap-2 border-[#2B468B]/30 bg-white text-[#2B468B] hover:bg-[#EEF2FA]"
      }
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? copiedLabel : label}
    </Button>
  );
}
