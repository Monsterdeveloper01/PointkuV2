"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyPinButton({ pin }: { pin: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(pin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1.5"
      onClick={handleCopy}
    >
      {copied ? (
        <>
          <Check className="size-4 text-emerald-600" />
          Tersalin
        </>
      ) : (
        <>
          <Copy className="size-4" />
          Salin PIN
        </>
      )}
    </Button>
  );
}
