import type { Metadata } from "next";
import Link from "next/link";
import { Award, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { loadEventCertificateRecipients } from "@/modules/certificates/recipients";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verifikasi Sertifikat",
  description:
    "Cek keaslian e-sertifikat lomba yang diterbitkan melalui platform Pointku.",
  robots: { index: false, follow: false },
};

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const normalizedCode = decodeURIComponent(rawCode).trim().toUpperCase();

  // Format: PK-<eventPin>-<participantCode>-<tag>
  const parts = normalizedCode.split("-");
  const eventPin = parts.length >= 4 && parts[0] === "PK" ? parts[1] : "";

  let matched: {
    eventTitle: string;
    eventDateFormatted: string;
    participantName: string;
    participantCode: string;
    categoryName: string;
    awardTitle: string;
    certificateCode: string;
  } | null = null;

  if (eventPin) {
    const event = await prisma.event.findFirst({
      where: { judgePin: eventPin },
      select: { id: true },
    });

    if (event) {
      const data = await loadEventCertificateRecipients(event.id);
      const found = data?.recipients.find(
        (r) => r.certificateCode.toUpperCase() === normalizedCode
      );
      if (data && found) {
        matched = {
          eventTitle: data.eventTitle,
          eventDateFormatted: data.eventDateFormatted,
          participantName: found.participantName,
          participantCode: found.participantCode,
          categoryName: found.categoryName,
          awardTitle: found.awardTitle,
          certificateCode: found.certificateCode,
        };
      }
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <Card className="w-full max-w-lg border-border/80 bg-white shadow-sm">
        <CardHeader className="items-center text-center">
          {matched ? (
            <>
              <div className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="size-8" />
              </div>
              <Badge className="mb-2 bg-emerald-600 text-white hover:bg-emerald-600">
                Sertifikat Terverifikasi Asli
              </Badge>
              <CardTitle className="text-xl text-[#2B2F36]">
                {matched.participantName}
              </CardTitle>
              <CardDescription>
                Diterbitkan resmi melalui sistem Pointku
              </CardDescription>
            </>
          ) : (
            <>
              <div className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-red-50 text-[#D6000D]">
                <ShieldAlert className="size-8" />
              </div>
              <Badge variant="destructive" className="mb-2">
                Tidak Ditemukan
              </Badge>
              <CardTitle className="text-xl text-[#2B2F36]">
                Kode Sertifikat Tidak Valid
              </CardTitle>
              <CardDescription>
                Kode <span className="font-mono">{normalizedCode}</span> tidak
                cocok dengan catatan resmi lomba di Pointku.
              </CardDescription>
            </>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {matched ? (
            <div className="space-y-2.5 rounded-xl border bg-[#F8FAFC] p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Event</span>
                <span className="text-right font-semibold text-[#2B2F36]">
                  {matched.eventTitle}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Tanggal</span>
                <span className="text-right font-medium text-[#2B2F36]">
                  {matched.eventDateFormatted}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Jenjang / Divisi</span>
                <Badge variant="outline">{matched.categoryName}</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Gelar / Status</span>
                <Badge className="gap-1 bg-[#2B468B] text-white hover:bg-[#2B468B]">
                  <Award className="size-3" />
                  {matched.awardTitle}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3 border-t pt-2.5">
                <span className="text-muted-foreground">Kode Sertifikat</span>
                <span className="font-mono text-xs font-bold text-[#2B468B]">
                  {matched.certificateCode}
                </span>
              </div>
            </div>
          ) : null}

          <div className="flex justify-center pt-1">
            <Button asChild variant="outline" size="sm">
              <Link href="/">Kembali ke Beranda Pointku</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
