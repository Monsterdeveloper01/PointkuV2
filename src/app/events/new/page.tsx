import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Database } from "lucide-react";
import {
  CreateEventFlow,
  type SelectableModule,
} from "@/components/create-event-flow";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isDemoUserEmail } from "@/core/auth/demo";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ modules?: string }>;
}) {
  const user = await requireUser("/events/new");
  if (isDemoUserEmail(user.email)) {
    redirect("/demo/exit?to=/register");
  }
  const { modules: preselectedRaw } = await searchParams;
  const initialSelectedIds = preselectedRaw
    ? preselectedRaw
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  let modules: SelectableModule[] = [];
  let dbError = false;

  try {
    modules = await prisma.module.findMany({
      where: { isActive: true, comingSoon: false },
      orderBy: { price: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        price: true,
      },
    });
  } catch (error) {
    console.error("Failed to load modules:", error);
    dbError = true;
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
            Kembali ke Dashboard
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Buat Event Baru
        </h1>
        <p className="text-sm text-muted-foreground">
          Isi detail lomba, pilih modul sesuai kebutuhan, lalu lanjutkan ke
          halaman pembayaran untuk verifikasi &amp; aktivasi event.
        </p>
      </div>

      {dbError || modules.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-600">
              <Database className="size-5" />
              <CardTitle>Modul database belum tersedia</CardTitle>
            </div>
            <CardDescription>
              {dbError
                ? "Tidak dapat terhubung ke PostgreSQL. Periksa DATABASE_URL di file .env."
                : "Tabel Module masih kosong. Jalankan seed terlebih dahulu."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
              {"npx prisma db push\nnpx prisma db seed"}
            </pre>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">Kembali</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <CreateEventFlow
          modules={modules}
          initialSelectedIds={initialSelectedIds}
        />
      )}
    </main>
  );
}
