"use client";

import { useState } from "react";
import { ClipboardCheck, GitFork } from "lucide-react";
import { Button } from "@/components/ui/button";

export function JudgeModeTabs({
  rubricPanel,
  bracketPanel,
  bracketMatchCount,
}: {
  rubricPanel: React.ReactNode;
  bracketPanel: React.ReactNode;
  bracketMatchCount: number;
}) {
  const [mode, setMode] = useState<"rubric" | "bracket">(
    bracketMatchCount > 0 ? "bracket" : "rubric"
  );

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-lg border bg-white p-1 shadow-xs">
        <Button
          type="button"
          size="sm"
          variant={mode === "rubric" ? "default" : "ghost"}
          className="gap-1.5"
          onClick={() => setMode("rubric")}
        >
          <ClipboardCheck className="size-4" />
          Penilaian Rubrik
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "bracket" ? "default" : "ghost"}
          className="gap-1.5"
          onClick={() => setMode("bracket")}
        >
          <GitFork className="size-4" />
          Skor Bracket ({bracketMatchCount})
        </Button>
      </div>

      {mode === "bracket" ? bracketPanel : rubricPanel}
    </div>
  );
}
