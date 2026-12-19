"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { enterJudgePortalAction } from "@/app/juri/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function JudgeLoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pin, setPin] = useState("");
  const [judgeName, setJudgeName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await enterJudgePortalAction({ pin, judgeName });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader className="space-y-2">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </div>
        <CardTitle className="text-xl">Masuk Portal Juri</CardTitle>
        <CardDescription>
          Masukkan Kode PIN Event dan Nama Juri persis seperti yang didaftarkan
          panitia di Master Juri.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="judge-pin">Kode PIN Event</Label>
            <Input
              id="judge-pin"
              placeholder="Contoh: A7K9M2"
              className="font-mono uppercase tracking-[0.15em]"
              value={pin}
              onChange={(e) => setPin(e.target.value.toUpperCase())}
              disabled={isPending}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="judge-name">Nama Juri (sesuai Master Juri)</Label>
            <Input
              id="judge-name"
              placeholder="Contoh: Kapten Budi Santoso"
              value={judgeName}
              onChange={(e) => setJudgeName(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Memverifikasi..." : "Masuk & Mulai Menilai"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
