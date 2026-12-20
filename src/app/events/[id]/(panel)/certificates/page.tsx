import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, PlusCircle } from "lucide-react";
import { CertificatesWorkspace } from "@/components/certificates-workspace";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import { loadEventCertificateRecipients } from "@/modules/certificates/recipients";
import {
  parseCertificateElements,
  type CertificateTargetType,
} from "@/modules/certificates/types";

export const dynamic = "force-dynamic";

export default async function EventCertificatesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/certificates`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "certificate" } },
        take: 1,
        select: { id: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true },
      },
      certificateTemplates: {
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const hasCertificate = event.modules.length > 0;
  const recipientData = hasCertificate
    ? await loadEventCertificateRecipients(event.id)
    : null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#2B2F36]">
          <Award className="size-6 text-[#2B468B]" />
          E-Sertifikat Otomatis
        </h1>
        <p className="text-sm text-muted-foreground">
          Desain template drag &amp; drop, tarik pemenang otomatis dari
          AwardRule &amp; Bracket, lengkap dengan QR verifikasi dan download
          massal (.ZIP).
        </p>
      </div>

      {!hasCertificate ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Modul E-Sertifikat Otomatis Belum Aktif</CardTitle>
            <CardDescription>
              Aktifkan add-on <strong>E-Sertifikat Otomatis (Rp15.000)</strong>{" "}
              untuk membuka mini-editor WYSIWYG, QR Code verifikasi, dan export
              massal PDF/PNG/ZIP.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              asChild
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Link href={`/events/${event.id}/modules/add`}>
                <PlusCircle className="size-4" />
                Aktifkan Add-on Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <CertificatesWorkspace
          eventId={event.id}
          categories={event.categories}
          recipients={recipientData?.recipients ?? []}
          templates={event.certificateTemplates.map((t) => ({
            id: t.id,
            name: t.name,
            categoryId: t.categoryId,
            targetType:
              t.targetType === "WINNERS" || t.targetType === "PARTICIPANTS"
                ? (t.targetType as CertificateTargetType)
                : "ALL",
            backgroundUrl: t.backgroundUrl,
            canvasWidth: t.canvasWidth,
            canvasHeight: t.canvasHeight,
            elements: parseCertificateElements(t.elements),
          }))}
        />
      )}
    </div>
  );
}
