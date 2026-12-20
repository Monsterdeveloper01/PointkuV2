"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Award,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderTree,
  GitFork,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  MinusCircle,
  PlusCircle,
  ScrollText,
  Search,
  Settings2,
  Ticket,
  Timer,
  Trophy,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { DemoLiveTour } from "@/components/demo-live-tour";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getEventStatusLabel, type EventStatus } from "@/core/events";
import { cn } from "@/lib/utils";

export interface EventSidebarProps {
  eventId: string;
  eventTitle: string;
  eventStatus: EventStatus;
  userName: string;
  organizationName: string | null;
  counts: {
    categories: number;
    participants: number;
    judges: number;
  };
  hasRubric: boolean;
  hasLeaderboard: boolean;
  hasBracket: boolean;
  hasCertificate?: boolean;
  hasTicketing?: boolean;
  isDemoMode?: boolean;
}

interface SidebarNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  external?: boolean;
  count?: number;
  hint?: string;
}

interface SidebarGroup {
  id: "setup" | "scoring" | "output";
  title: string;
  items: SidebarNavItem[];
}

export function EventSidebarShell({
  sidebar,
  children,
}: {
  sidebar: EventSidebarProps;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const basePath = `/events/${sidebar.eventId}`;

  function isActive(href: string, exact = false) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const groups: SidebarGroup[] = useMemo(() => {
    const setupItems: SidebarNavItem[] = [
      {
        label: "Jenjang / Divisi",
        href: `${basePath}/categories`,
        icon: FolderTree,
        count: sidebar.counts.categories,
        hint: "Format Rubrik / Bracket",
      },
      {
        label: "Peserta",
        href: `${basePath}/participants`,
        icon: Users,
        count: sidebar.counts.participants,
        hint: "Daftar tim & kode",
      },
      {
        label: "Master Juri",
        href: `${basePath}/judges`,
        icon: UserCheck,
        count: sidebar.counts.judges,
        hint: "PIN & penugasan",
      },
    ];

    const scoringItems: SidebarNavItem[] = [
      ...(sidebar.hasRubric
        ? [
            {
              label: "Modul Rubrikasi",
              href: `${basePath}/rubric`,
              icon: ClipboardCheck,
              hint: "Kriteria & pengali",
            },
            {
              label: "Timer Lapangan",
              href: `${basePath}/timer`,
              icon: Timer,
              hint: "Stopwatch & penalti otomatis",
            },
            {
              label: "Penalti / Pengurangan",
              href: `${basePath}/penalties`,
              icon: MinusCircle,
              hint: "Preset & log potongan",
            },
          ]
        : []),
      ...(sidebar.hasBracket
        ? [
            {
              label: "Turnamen, Liga & Bracket",
              href: `${basePath}/bracket`,
              icon: GitFork,
              hint: "Grup, klasemen & gugur",
            },
          ]
        : []),
      ...(sidebar.hasTicketing
        ? [
            {
              label: "Tiket & QR Gate",
              href: `${basePath}/ticketing`,
              icon: Ticket,
              hint: "Suporter & scan masuk",
            },
          ]
        : []),
    ];

    const outputItems: SidebarNavItem[] = [
      {
        label: "Monitor Nilai Live",
        href: `${basePath}/live-recap`,
        icon: Activity,
        hint: "Sum & prediksi juara",
      },
      {
        label: "Juara & Peringkat",
        href: `${basePath}/awards`,
        icon: Award,
        hint: "Custom gelar juara",
      },
      ...(sidebar.hasLeaderboard
        ? [
            {
              label: "Atur Leaderboard",
              href: `${basePath}/leaderboard-settings`,
              icon: Settings2,
              hint: "Publik & jadwal buka",
            },
            {
              label: "Lihat Leaderboard",
              href: `${basePath}/leaderboard`,
              icon: Trophy,
              external: true,
              hint: "Layar publik & proyektor",
            },
          ]
        : []),
      ...(sidebar.hasCertificate
        ? [
            {
              label: "E-Sertifikat",
              href: `${basePath}/certificates`,
              icon: ScrollText,
              hint: "Editor & unduh ZIP",
            },
          ]
        : []),
      ...(sidebar.hasTicketing
        ? [
            {
              label: "Kotak Protes",
              href: `${basePath}/protests`,
              icon: MessageSquareWarning,
              hint: "Sanggahan nilai peserta",
            },
          ]
        : []),
      {
        label: "Berita Acara & Export",
        href: `${basePath}/reports`,
        icon: FileText,
        hint: "PDF A4, Excel & CSV",
      },
    ];

    return [
      { id: "setup", title: "Persiapan Event", items: setupItems },
      ...(scoringItems.length > 0
        ? [{ id: "scoring" as const, title: "Penilaian & Lomba", items: scoringItems }]
        : []),
      { id: "output", title: "Hasil & Output", items: outputItems },
    ];
  }, [
    basePath,
    sidebar.counts.categories,
    sidebar.counts.participants,
    sidebar.counts.judges,
    sidebar.hasRubric,
    sidebar.hasBracket,
    sidebar.hasLeaderboard,
    sidebar.hasCertificate,
    sidebar.hasTicketing,
  ]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!trimmedQuery) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(trimmedQuery) ||
            (item.hint ?? "").toLowerCase().includes(trimmedQuery)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, trimmedQuery]);

  function toggleGroup(groupId: string) {
    setCollapsed((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }

  function renderNavLink(item: SidebarNavItem) {
    const Icon = item.icon;
    const active = !item.external && isActive(item.href, item.exact);
    return (
      <Link
        key={item.href}
        href={item.href}
        target={item.external ? "_blank" : undefined}
        rel={item.external ? "noreferrer" : undefined}
        onClick={() => setMobileOpen(false)}
        className={cn(
          "group relative flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors",
          active
            ? "bg-[#EEF2FA] font-semibold text-[#2B468B]"
            : "font-medium text-[#2B2F36]/85 hover:bg-[#F8FAFC] hover:text-[#2B2F36]"
        )}
      >
        {active ? (
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-[#2B468B]"
          />
        ) : null}
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={cn(
              "size-4 shrink-0",
              active
                ? "text-[#2B468B]"
                : "text-muted-foreground group-hover:text-[#2B468B]"
            )}
          />
          <span className="min-w-0">
            <span className="block truncate leading-tight">{item.label}</span>
            {item.hint ? (
              <span
                className={cn(
                  "block truncate text-[10px] font-normal",
                  active ? "text-[#2B468B]/75" : "text-muted-foreground"
                )}
              >
                {item.hint}
              </span>
            ) : null}
          </span>
        </span>
        {item.count !== undefined ? (
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] tabular-nums",
              active
                ? "bg-[#2B468B] text-white"
                : "bg-muted text-muted-foreground"
            )}
          >
            {item.count}
          </span>
        ) : item.external ? (
          <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
        ) : null}
      </Link>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand + Event Switcher */}
      <div className="space-y-3 border-b px-3.5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold tracking-tight text-[#2B2F36]"
          >
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={26}
              height={26}
              className="size-6.5 rounded-md object-contain"
            />
            <span className="text-base">
              Point<span className="text-[#2B468B]">Ku</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="rounded-xl border bg-[#F8FAFC] p-2.5">
          <p className="line-clamp-2 text-xs font-bold leading-snug text-[#2B2F36]">
            {sidebar.eventTitle}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge
              variant={sidebar.eventStatus === "ACTIVE" ? "default" : "secondary"}
              className="text-[10px]"
            >
              {getEventStatusLabel(sidebar.eventStatus)}
            </Badge>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2B468B] hover:underline"
              onClick={() => setMobileOpen(false)}
            >
              <ArrowLeft className="size-3" />
              Semua Event
            </Link>
          </div>
        </div>

        {/* Quick Menu Search (scalable for many modules) */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu / modul..."
            aria-label="Cari menu atau modul"
            className="h-8 w-full rounded-lg border border-input bg-[#F8FAFC] pr-2.5 pl-8 text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-[#2B468B]/50 focus:bg-white"
          />
        </div>
      </div>

      {/* Navigation Menus */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
        {/* Pinned Summary */}
        {!trimmedQuery ? (
          <div>
            {renderNavLink({
              label: "Ringkasan Event",
              href: basePath,
              icon: LayoutDashboard,
              exact: true,
            })}
          </div>
        ) : null}

        {/* Grouped & Collapsible Navigation */}
        {filteredGroups.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            Menu &ldquo;{searchQuery}&rdquo; tidak ditemukan.
          </p>
        ) : (
          filteredGroups.map((group) => {
            const hasActiveChild = group.items.some(
              (item) => !item.external && isActive(item.href, item.exact)
            );
            const isOpen =
              Boolean(trimmedQuery) ||
              hasActiveChild ||
              !collapsed[group.id];

            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:bg-[#F8FAFC] hover:text-[#2B2F36]"
                >
                  <span className="flex items-center gap-1.5">
                    {group.title}
                    <span className="rounded bg-muted px-1 py-px text-[9px] font-semibold tabular-nums text-muted-foreground">
                      {group.items.length}
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-150",
                      isOpen ? "rotate-0" : "-rotate-90"
                    )}
                  />
                </button>
                {isOpen ? (
                  <div className="space-y-0.5">{group.items.map(renderNavLink)}</div>
                ) : null}
              </div>
            );
          })
        )}

        {/* Quick Access (always easy to spot) */}
        <div className="space-y-1.5 border-t pt-3">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Akses Cepat
          </p>
          <Link
            href={`${basePath}/modules/add`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "group flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-sm font-semibold transition-colors",
              isActive(`${basePath}/modules/add`, false)
                ? "border-[#2B468B] bg-[#2B468B] text-white shadow-xs"
                : "border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B] hover:bg-[#2B468B] hover:text-white"
            )}
          >
            <span className="flex items-center gap-2.5">
              <PlusCircle className="size-4" />
              Tambah Modul
            </span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                isActive(`${basePath}/modules/add`, false)
                  ? "bg-white/20 text-white"
                  : "bg-[#D6000D] text-white group-hover:bg-white/20"
              )}
            >
              Add-on
            </span>
          </Link>
          <Link
            href="/juri"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#2B2F36]/85 transition-colors hover:bg-[#FEF2F2] hover:text-[#D6000D]"
          >
            <span className="flex items-center gap-2.5">
              <KeyRound className="size-4 text-[#D6000D]" />
              Portal Juri (PIN)
            </span>
            <ExternalLink className="size-3.5 text-muted-foreground" />
          </Link>
          <Link
            href="/panduan"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#2B2F36]/85 transition-colors hover:bg-[#EEF2FA] hover:text-[#2B468B]"
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="size-4 text-[#2B468B]" />
              Panduan Pengguna
            </span>
            <ExternalLink className="size-3.5 text-muted-foreground" />
          </Link>
        </div>
      </nav>

      {/* Footer User Info */}
      <div className="border-t px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#2B2F36]">
              {sidebar.userName}
            </p>
            {sidebar.organizationName ? (
              <p className="truncate text-[11px] text-muted-foreground">
                {sidebar.organizationName}
              </p>
            ) : null}
          </div>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-[#D6000D]"
              title="Keluar"
              aria-label="Keluar"
            >
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Fixed Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
            className="inline-flex size-9 items-center justify-center rounded-md border text-[#2B2F36] hover:bg-muted"
          >
            <Menu className="size-5" />
          </button>
          <span className="truncate text-sm font-bold text-[#2B2F36]">
            {sidebar.eventTitle}
          </span>
          <Link
            href="/dashboard"
            className="text-xs font-medium text-[#2B468B]"
          >
            Event
          </Link>
        </header>

        {sidebar.isDemoMode ? (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 sm:px-6">
            <span>
              <strong>Mode Live Demo (Hanya Lihat)</strong> — Anda menjelajahi
              dashboard asli dengan data contoh. Perubahan tidak akan disimpan.
            </span>
            <a
              href="/demo/exit?to=/register"
              className="shrink-0 rounded-md bg-[#2B468B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#233A73]"
            >
              Buat Event Asli →
            </a>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>

      {sidebar.isDemoMode ? <DemoLiveTour eventId={sidebar.eventId} /> : null}
    </div>
  );
}
