import {
  Award,
  ClipboardCheck,
  FileText,
  GitFork,
  Layers,
  LayoutGrid,
  Megaphone,
  Ticket,
  Timer,
  Trophy,
  Tv,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  "clipboard-check": ClipboardCheck,
  "git-fork": GitFork,
  trophy: Trophy,
  timer: Timer,
  award: Award,
  ticket: Ticket,
  "file-text": FileText,
  megaphone: Megaphone,
  tv: Tv,
  "layout-grid": LayoutGrid,
};

export function ModuleIcon({
  name,
  className,
}: {
  name: string | null | undefined;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Layers;
  return <Icon className={className} />;
}

export interface CatalogModule {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  description: string | null;
  features: string[];
  icon: string | null;
  color: string | null;
  useCase: string | null;
  price: number;
  comingSoon: boolean;
}

export function normalizeModuleFeatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}
