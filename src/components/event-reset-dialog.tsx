"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Settings, Trash2 } from "lucide-react";
import { resetEventDataAction } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const REQUIRED_PHRASE = "Saya menghapus data ini dengan sadar";

export function EventResetDialog({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [showConfirmForm, setShowConfirmForm] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmationText, setConfirmationText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const phraseMatches = confirmationText.trim() === REQUIRED_PHRASE;
  const canSubmit = phraseMatches && password.length > 0 && !isPending;

  function resetModalState() {
    setShowConfirmForm(false);
    setPassword("");
    setConfirmationText("");
    setError(null);
    setSuccess(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    startTransition(async () => {
      const result = await resetEventDataAction({
        eventId,
        password,
        confirmationText,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSuccess(
        `Berhasil membersihkan ${result.deletedTotal} data dari event "${eventTitle}". Aktivitas ini telah dicatat di log admin.`
      );
      setPassword("");
      setConfirmationText("");
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetModalState();
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 text-muted-foreground hover:bg-muted hover:text-[#2B2F36]"
          aria-label={`Pengaturan event ${eventTitle}`}
          title="Pengaturan & Bersihkan Data"
        >
          <Settings className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#2B2F36]">
            <Settings className="size-4 text-[#2B468B]" />
            Pengaturan Event
          </DialogTitle>
          <DialogDescription className="truncate font-medium text-foreground">
            {eventTitle}
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-50 p-3.5 text-sm text-emerald-800">
              {success}
            </div>
            <DialogFooter>
              <Button
                type="button"
                className="bg-[#2B468B] text-white hover:bg-[#233A73]"
                onClick={() => {
                  setOpen(false);
                  resetModalState();
                }}
              >
                Tutup
              </Button>
            </DialogFooter>
          </div>
        ) : !showConfirmForm ? (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-red-200 bg-red-50/60 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#D6000D]" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#D6000D]">
                    Bersihkan Semua Data
                  </p>
                  <p className="text-xs leading-relaxed text-[#2B2F36]">
                    Menghapus seluruh data hasil testing di event ini:
                    <strong>
                      {" "}
                      nilai juri, log penalti, bracket/pertandingan, peserta,
                      aturan juara, master juri, jenjang, dan konfigurasi rubrik
                    </strong>
                    .
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Status pembayaran, modul aktif, dan PIN event tetap aman.
                    Tindakan ini wajib otorisasi password dan dicatat di log
                    admin.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="mt-3 w-full gap-1.5 bg-[#D6000D] hover:bg-[#B5000B]"
                onClick={() => setShowConfirmForm(true)}
              >
                <Trash2 className="size-4" />
                Bersihkan Semua Data
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-1">
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#D6000D]">
              <strong>Perhatian:</strong> Semua data nilai, penalti, peserta,
              juri, jenjang, dan rubrik pada event{" "}
              <strong>{eventTitle}</strong> akan dihapus permanen dan dicatat di
              audit log admin.
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`reset-password-${eventId}`}>
                Password Akun Anda (Otorisasi)
              </Label>
              <Input
                id={`reset-password-${eventId}`}
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan password login Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`reset-confirm-${eventId}`}>
                Ketik Kalimat Konfirmasi
              </Label>
              <p className="rounded bg-muted px-2.5 py-1.5 font-mono text-xs text-[#2B2F36] select-all">
                {REQUIRED_PHRASE}
              </p>
              <Input
                id={`reset-confirm-${eventId}`}
                placeholder={REQUIRED_PHRASE}
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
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

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="ghost"
                disabled={isPending}
                onClick={() => {
                  setShowConfirmForm(false);
                  setError(null);
                }}
              >
                Kembali
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!canSubmit}
                className="gap-1.5 bg-[#D6000D] hover:bg-[#B5000B]"
              >
                <Trash2 className="size-4" />
                {isPending ? "Membersihkan..." : "Konfirmasi & Hapus Data"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
