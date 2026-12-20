import { History } from "lucide-react";
import { AdminAddonOrdersPanel } from "@/components/admin-addon-orders-panel";
import { AdminLoginForm } from "@/components/admin-login-form";
import { AdminPaymentsPanel } from "@/components/admin-payments-panel";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  isAdminAuthenticated,
  isAdminPasswordConfigured,
} from "@/core/admin/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function formatSummary(summary: unknown): string {
  if (!summary || typeof summary !== "object") return "—";
  const obj = summary as Record<string, unknown>;
  const labels: [string, string][] = [
    ["scores", "nilai"],
    ["participants", "peserta"],
    ["judges", "juri"],
    ["categories", "jenjang"],
    ["matches", "match"],
    ["penaltyLogs", "penalti"],
    ["penaltyRules", "preset penalti"],
    ["awardRules", "juara"],
    ["certificateTemplates", "template sertifikat"],
  ];
  const parts = labels
    .map(([key, label]) => {
      const num = Number(obj[key] ?? 0);
      return Number.isFinite(num) && num > 0 ? `${num} ${label}` : null;
    })
    .filter((p): p is string => Boolean(p));
  return parts.length > 0 ? parts.join(", ") : "Event sudah kosong";
}

export default async function HiddenAdminPage() {
  const configured = isAdminPasswordConfigured();
  const authed = await isAdminAuthenticated();

  if (!configured || !authed) {
    return <AdminLoginForm configured={configured} />;
  }

  const [events, addonOrders, resetLogs] = await Promise.all([
    prisma.event.findMany({
      orderBy: [{ paymentUploadedAt: "desc" }, { createdAt: "desc" }],
      include: {
        user: { select: { name: true, email: true } },
        modules: { include: { module: { select: { name: true } } } },
      },
    }),
    prisma.moduleAddonOrder.findMany({
      orderBy: [{ uploadedAt: "desc" }],
      include: {
        event: {
          select: {
            id: true,
            title: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
    }),
    prisma.eventResetLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const pendingAddonCount = addonOrders.filter(
    (o) => o.paymentStatus === "PENDING"
  ).length;

  return (
    <div className="min-h-screen space-y-6 bg-[#F8FAFC] pb-12">
      <AdminPaymentsPanel
        pendingAddonCount={pendingAddonCount}
        events={events.map((ev) => ({
          id: ev.id,
          title: ev.title,
          ownerName: ev.user?.name ?? "User",
          ownerEmail: ev.user?.email ?? "—",
          totalPrice: ev.totalPrice,
          status: ev.status,
          paymentStatus: ev.paymentStatus,
          paymentSenderName: ev.paymentSenderName,
          paymentUploadedAt: ev.paymentUploadedAt?.toISOString() ?? null,
          paymentReviewedAt: ev.paymentReviewedAt?.toISOString() ?? null,
          paymentRejectReason: ev.paymentRejectReason,
          hasProof: Boolean(ev.paymentProofPath),
          moduleNames: ev.modules.map((m) => m.module.name),
          createdAt: ev.createdAt.toISOString(),
        }))}
      />

      <div id="addon-orders" className="mx-auto max-w-6xl scroll-mt-20 space-y-6 px-4 sm:px-6">
        <AdminAddonOrdersPanel
          orders={addonOrders.map((o) => ({
            id: o.id,
            eventId: o.eventId,
            eventTitle: o.event.title,
            ownerName: o.event.user?.name ?? "User",
            ownerEmail: o.event.user?.email ?? "—",
            moduleNames: o.moduleNames,
            totalPrice: o.totalPrice,
            paymentStatus: o.paymentStatus,
            senderName: o.senderName,
            hasProof: Boolean(o.proofPath),
            uploadedAt: o.uploadedAt.toISOString(),
            rejectReason: o.rejectReason,
          }))}
        />

        <Card className="bg-white">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="size-5 text-[#D6000D]" />
                  Audit Log Reset Data Event
                </CardTitle>
                <CardDescription>
                  Catatan permanen setiap kali user menjalankan{" "}
                  <strong>Bersihkan Semua Data</strong> dari dashboard.
                </CardDescription>
              </div>
              <Badge variant="outline" className="tabular-nums">
                {resetLogs.length} riwayat
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {resetLogs.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                Belum ada riwayat reset data event.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F8FAFC]">
                      <TableHead>Waktu</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Data yang Dibersihkan</TableHead>
                      <TableHead>IP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resetLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-xs tabular-nums">
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(log.createdAt)}
                        </TableCell>
                        <TableCell className="text-sm font-semibold text-[#2B2F36]">
                          {log.eventTitle}
                        </TableCell>
                        <TableCell className="text-xs">
                          <p className="font-medium text-foreground">
                            {log.userName}
                          </p>
                          <p className="text-muted-foreground">
                            {log.userEmail}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatSummary(log.summary)}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {log.ipAddress ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
