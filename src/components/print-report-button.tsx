"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintReportButton() {
  return (
    <Button
      type="button"
      size="sm"
      className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
      onClick={() => window.print()}
    >
      <Printer className="size-4" />
      Cetak Berita Acara (PDF)
    </Button>
  );
}
