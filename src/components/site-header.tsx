import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/core/auth/session";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold tracking-tight text-foreground"
          >
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={32}
              height={32}
              className="size-8 rounded-md object-contain"
              priority
            />
            <span className="text-lg text-[#2B2F36]">
              Point<span className="text-[#2B468B]">Ku</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <Link
              href="/#fitur"
              className="transition-colors hover:text-foreground"
            >
              Fitur
            </Link>
            <Link
              href="/#modul"
              className="transition-colors hover:text-foreground"
            >
              Modul
            </Link>
            <Link
              href="/#harga"
              className="transition-colors hover:text-foreground"
            >
              Harga
            </Link>
            <Link
              href="/leaderboard"
              className="transition-colors hover:text-[#D6000D]"
            >
              Live Leaderboard
            </Link>
            <Link
              href="/demo"
              className="transition-colors hover:text-[#2B468B]"
            >
              Demo
            </Link>
            <Link
              href="/panduan"
              className="transition-colors hover:text-[#2B468B]"
            >
              Panduan
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
              <form action={logoutAction}>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                >
                  <LogOut className="size-3.5" />
                  <span className="hidden sm:inline">Keluar</span>
                </Button>
              </form>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Masuk</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="bg-primary text-primary-foreground transition-transform duration-150 hover:bg-primary/90 active:scale-[0.97]"
              >
                <Link href="/register">Buat Event · Mulai Rp35rb</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
