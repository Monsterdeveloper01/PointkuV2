"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { adminLoginAction } from "@/app/pk-ops-9f4k2m7q/actions";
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

export function AdminLoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await adminLoginAction(password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassword("");
      router.refresh();
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <Card className="w-full max-w-sm border-border/80 bg-white shadow-sm">
        <CardHeader className="items-center text-center">
          <Image
            src="/brand/icon-favicon.png"
            alt="PointKu"
            width={40}
            height={40}
            className="mb-2 size-10 rounded-lg object-contain"
          />
          <CardTitle className="text-xl text-[#2B2F36]">
            Admin Verifikasi Pembayaran
          </CardTitle>
          <CardDescription>
            Masukkan password admin dari konfigurasi environment server.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!configured ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-center text-xs text-amber-900">
              Variabel <code>ADMIN_PASSWORD</code> belum diisi di file{" "}
              <code>.env</code>. Tambahkan terlebih dahulu lalu restart server.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Password Admin</Label>
                <Input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={isPending}
                className="w-full gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <Lock className="size-4" />
                {isPending ? "Memverifikasi..." : "Masuk Admin"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
