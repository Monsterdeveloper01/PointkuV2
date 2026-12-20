"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Copy, Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  copyAllRubricToCategoriesAction,
  saveCategoryRubricAction,
} from "@/app/events/[id]/rubric/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_TIER_GROUPS,
  type CategoryRubricConfig,
  type RubricScoringType,
  type WeightMode,
} from "@/modules/rubric";
import { getTotalCategoryWeight } from "@/modules/rubric/validation";

export interface RubricCategoryTab {
  id: string;
  name: string;
  itemCount: number;
}

interface EditableTier {
  id: string;
  label: string;
  valuesText: string;
}

interface EditableSubCriterion {
  id: string;
  label: string;
  description: string;
  weight: string;
  scoringType: RubricScoringType;
  minScore: string;
  maxScore: string;
  tiers: EditableTier[];
}

interface EditableSection {
  id: string;
  title: string;
  description: string;
  judgeAggregation: "SUM" | "AVG";
  items: EditableSubCriterion[];
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function defaultTiersEditable(): EditableTier[] {
  return DEFAULT_TIER_GROUPS.map((t) => ({
    id: t.id,
    label: t.label,
    valuesText: t.values.join(", "),
  }));
}

function createEmptyItem(): EditableSubCriterion {
  return {
    id: makeUid("sub"),
    label: "",
    description: "",
    weight: "1",
    scoringType: "TIERED",
    minScore: "1",
    maxScore: "100",
    tiers: defaultTiersEditable(),
  };
}

function createEmptySection(): EditableSection {
  return {
    id: makeUid("sec"),
    title: "",
    description: "",
    judgeAggregation: "SUM",
    items: [createEmptyItem()],
  };
}

function configToEditable(config: CategoryRubricConfig | undefined): {
  weightMode: WeightMode;
  sections: EditableSection[];
} {
  if (!config || config.sections.length === 0) {
    return {
      weightMode: config?.weightMode ?? "MULTIPLIER",
      sections: [createEmptySection()],
    };
  }

  return {
    weightMode: config.weightMode,
    sections: config.sections.map((sec) => ({
      id: sec.id,
      title: sec.title,
      description: sec.description ?? "",
      judgeAggregation: sec.judgeAggregation === "AVG" ? "AVG" : "SUM",
      items: sec.items.map((item) => ({
        id: item.id,
        label: item.label,
        description: item.description ?? "",
        weight: String(item.weight),
        scoringType: item.scoringType,
        minScore: String(item.minScore ?? 1),
        maxScore: String(item.maxScore ?? 100),
        tiers:
          item.tiers && item.tiers.length > 0
            ? item.tiers.map((t) => ({
                id: t.id,
                label: t.label,
                valuesText: t.values.join(", "),
              }))
            : defaultTiersEditable(),
      })),
    })),
  };
}

function parseValuesText(text: string): number[] {
  return text
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part));
}

function getDuplicateTierValues(tiers: EditableTier[]): Set<number> {
  const seen = new Set<number>();
  const duplicates = new Set<number>();
  for (const tier of tiers) {
    const local = parseValuesText(tier.valuesText);
    for (const num of local) {
      if (!Number.isFinite(num)) continue;
      if (seen.has(num)) {
        duplicates.add(num);
      } else {
        seen.add(num);
      }
    }
  }
  return duplicates;
}

function suggestNextTierValues(tiers: EditableTier[]): string {
  const usedNumbers: number[] = [];
  let lastCount = 3;

  for (const tier of tiers) {
    const nums = parseValuesText(tier.valuesText).filter(
      (n) => Number.isFinite(n) && n >= 0
    );
    if (nums.length > 0) {
      usedNumbers.push(...nums);
      lastCount = nums.length;
    }
  }

  const groupSize = Math.min(Math.max(lastCount, 1), 5);
  if (usedNumbers.length === 0) {
    return Array.from({ length: groupSize }, (_, i) => i + 1).join(", ");
  }

  const maxUsed = Math.max(...usedNumbers);
  const start = Math.floor(maxUsed) + 1;
  const usedSet = new Set(usedNumbers);
  const next: number[] = [];
  let candidate = start;

  while (next.length < groupSize) {
    if (!usedSet.has(candidate)) {
      next.push(candidate);
    }
    candidate += 1;
  }

  return next.join(", ");
}

function createItemFromTemplate(
  template?: EditableSubCriterion
): EditableSubCriterion {
  if (!template) return createEmptyItem();

  return {
    id: makeUid("sub"),
    label: "",
    description: "",
    weight: template.weight,
    scoringType: template.scoringType,
    minScore: template.minScore,
    maxScore: template.maxScore,
    tiers:
      template.tiers.length > 0
        ? template.tiers.map((t) => ({
            id: makeUid("tier"),
            label: t.label,
            valuesText: t.valuesText,
          }))
        : defaultTiersEditable(),
  };
}

function getLastTemplateItem(
  sections: EditableSection[],
  preferredSecIdx?: number
): EditableSubCriterion | undefined {
  if (preferredSecIdx !== undefined) {
    const sec = sections[preferredSecIdx];
    if (sec && sec.items.length > 0) {
      return sec.items[sec.items.length - 1];
    }
  }
  for (let i = sections.length - 1; i >= 0; i--) {
    const items = sections[i]?.items;
    if (items && items.length > 0) {
      return items[items.length - 1];
    }
  }
  return undefined;
}

function buildRubricPayload(
  weightMode: WeightMode,
  sections: EditableSection[]
) {
  return {
    weightMode,
    sections: sections.map((sec) => ({
      id: sec.id,
      title: sec.title,
      description: sec.description,
      judgeAggregation: sec.judgeAggregation,
      items: sec.items.map((item) =>
        item.scoringType === "TIERED"
          ? {
              id: item.id,
              label: item.label,
              description: item.description,
              weight: Number(item.weight),
              scoringType: "TIERED" as const,
              tiers: item.tiers.map((t) => ({
                id: t.id,
                label: t.label,
                values: parseValuesText(t.valuesText),
              })),
            }
          : {
              id: item.id,
              label: item.label,
              description: item.description,
              weight: Number(item.weight),
              scoringType: "RANGE" as const,
              minScore: Number(item.minScore),
              maxScore: Number(item.maxScore),
            }
      ),
    })),
  };
}

function getAutoSaveBlocker(
  weightMode: WeightMode,
  sections: EditableSection[],
  totalWeight: number
): string | null {
  if (sections.length === 0) {
    return "Minimal harus ada 1 kriteria utama.";
  }

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const sec = sections[sIdx];
    if (!sec.title.trim()) {
      return `Isi judul Kriteria Utama #${sIdx + 1} terlebih dahulu.`;
    }
    if (sec.items.length === 0) {
      return `Tambahkan minimal 1 sub-kriteria pada "${sec.title}".`;
    }

    for (let iIdx = 0; iIdx < sec.items.length; iIdx++) {
      const item = sec.items[iIdx];
      if (!item.label.trim()) {
        return `Isi nama Sub-Kriteria #${iIdx + 1} di "${sec.title}".`;
      }
      const weightNum = Number(item.weight);
      if (!Number.isFinite(weightNum) || weightNum <= 0) {
        return `Bobot/pengali "${item.label}" harus lebih dari 0.`;
      }

      if (item.scoringType === "TIERED") {
        if (item.tiers.length === 0) {
          return `Tambahkan minimal 1 predikat pada "${item.label}".`;
        }
        for (const tier of item.tiers) {
          if (!tier.label.trim()) {
            return `Isi nama predikat pada "${item.label}".`;
          }
          const nums = parseValuesText(tier.valuesText);
          if (nums.length === 0 || nums.some((n) => !Number.isFinite(n) || n < 0)) {
            return `Isi angka predikat "${tier.label}" dengan benar.`;
          }
        }
        const dups = getDuplicateTierValues(item.tiers);
        if (dups.size > 0) {
          return `Ada angka duplikat (${Array.from(dups).join(", ")}) pada "${item.label}".`;
        }
      } else {
        const minNum = Number(item.minScore);
        const maxNum = Number(item.maxScore);
        if (!Number.isFinite(minNum) || !Number.isFinite(maxNum) || maxNum <= minNum) {
          return `Rentang nilai min–max pada "${item.label}" belum valid.`;
        }
      }
    }
  }

  if (weightMode === "PERCENTAGE" && Math.abs(totalWeight - 100) >= 0.001) {
    return `Total bobot persen ${totalWeight}% (harus 100%).`;
  }

  return null;
}

function formatTimeHHMMSS(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function RubricEditor({
  eventId,
  categories,
  activeCategoryId,
  allConfigs,
}: {
  eventId: string;
  categories: RubricCategoryTab[];
  activeCategoryId: string;
  allConfigs: Record<string, CategoryRubricConfig>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const initial = configToEditable(allConfigs[activeCategoryId]);
  const [weightMode, setWeightMode] = useState<WeightMode>(initial.weightMode);
  const [sections, setSections] = useState<EditableSection[]>(initial.sections);
  const [copySourceId, setCopySourceId] = useState<string>("");
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const activeCategory = categories.find((c) => c.id === activeCategoryId);
  const otherCategories = categories.filter((c) => c.id !== activeCategoryId);
  const copyableCategories = otherCategories.filter(
    (c) => (allConfigs[c.id]?.sections.length ?? 0) > 0
  );

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [targetCatIds, setTargetCatIds] = useState<string[]>([]);

  const serializedPayload = useMemo(
    () => buildRubricPayload(weightMode, sections),
    [weightMode, sections]
  );
  const serializedKey = useMemo(
    () => JSON.stringify(serializedPayload),
    [serializedPayload]
  );

  const lastSavedKeyRef = useRef<string>(serializedKey);
  const saveRequestIdRef = useRef(0);
  const [autoSaveState, setAutoSaveState] = useState<{
    status: "idle" | "dirty" | "saving" | "saved" | "waiting" | "error";
    text: string;
  }>({ status: "idle", text: "Auto-save aktif" });

  function serializeEditableItem(item: EditableSubCriterion) {
    return item.scoringType === "TIERED"
      ? {
          id: item.id,
          label: item.label,
          description: item.description,
          weight: Number(item.weight),
          scoringType: "TIERED" as const,
          tiers: item.tiers.map((t) => ({
            id: t.id,
            label: t.label,
            values: parseValuesText(t.valuesText),
          })),
        }
      : {
          id: item.id,
          label: item.label,
          description: item.description,
          weight: Number(item.weight),
          scoringType: "RANGE" as const,
          minScore: Number(item.minScore),
          maxScore: Number(item.maxScore),
        };
  }

  function openShareAllModal() {
    setTargetCatIds(otherCategories.map((c) => c.id));
    setShareModalOpen(true);
  }

  function toggleTargetCat(catId: string) {
    setTargetCatIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function handleConfirmShareAll() {
    if (targetCatIds.length === 0) return;
    setMessage(null);

    startTransition(async () => {
      const payload = {
        weightMode,
        sections: sections.map((sec) => ({
          id: sec.id,
          title: sec.title,
          description: sec.description,
          judgeAggregation: sec.judgeAggregation,
          items: sec.items.map(serializeEditableItem),
        })),
      };

      const result = await copyAllRubricToCategoriesAction(
        eventId,
        targetCatIds,
        payload
      );
      setShareModalOpen(false);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Semua kriteria & sub-kriteria berhasil diduplikasi ke ${result.copiedCount} jenjang lain.`,
      });
      router.refresh();
    });
  }

  const totalWeight = getTotalCategoryWeight(
    sections.map((s) => ({
      id: s.id,
      title: s.title,
      items: s.items.map((it) => ({
        id: it.id,
        label: it.label,
        weight: Number(it.weight) || 0,
        scoringType: it.scoringType,
      })),
    }))
  );
  const isPercentageValid =
    weightMode !== "PERCENTAGE" || Math.abs(totalWeight - 100) < 0.001;

  // Debounced auto-save when rubric changes and passes basic validation
  useEffect(() => {
    if (serializedKey === lastSavedKeyRef.current) return;

    const blocker = getAutoSaveBlocker(weightMode, sections, totalWeight);
    if (blocker) {
      const waitTimer = window.setTimeout(() => {
        setAutoSaveState({ status: "waiting", text: blocker });
      }, 250);
      return () => window.clearTimeout(waitTimer);
    }

    const dirtyTimer = window.setTimeout(() => {
      setAutoSaveState({
        status: "dirty",
        text: "Perubahan belum disimpan...",
      });
    }, 0);

    const saveTimer = window.setTimeout(async () => {
      const reqId = ++saveRequestIdRef.current;
      const targetKey = serializedKey;
      setAutoSaveState({
        status: "saving",
        text: "Menyimpan otomatis...",
      });

      const result = await saveCategoryRubricAction(
        eventId,
        activeCategoryId,
        serializedPayload
      );

      if (reqId !== saveRequestIdRef.current) return;

      if (!result.ok) {
        setAutoSaveState({
          status: "error",
          text: `Gagal auto-save: ${result.error}`,
        });
        return;
      }

      lastSavedKeyRef.current = targetKey;
      setAutoSaveState({
        status: "saved",
        text: `Tersimpan otomatis pukul ${formatTimeHHMMSS(new Date())}`,
      });
    }, 1200);

    return () => {
      window.clearTimeout(dirtyTimer);
      window.clearTimeout(saveTimer);
    };
  }, [
    serializedKey,
    serializedPayload,
    weightMode,
    sections,
    totalWeight,
    eventId,
    activeCategoryId,
  ]);

  function handleCopyFromCategory() {
    const sourceConfig = allConfigs[copySourceId];
    if (!sourceConfig || sourceConfig.sections.length === 0) return;

    const cloned = configToEditable(sourceConfig);
    setWeightMode(cloned.weightMode);
    setSections(
      cloned.sections.map((sec) => ({
        ...sec,
        id: makeUid("sec"),
        items: sec.items.map((item) => ({
          ...item,
          id: makeUid("sub"),
          tiers: item.tiers.map((t) => ({ ...t, id: makeUid("tier") })),
        })),
      }))
    );
    const sourceName =
      categories.find((c) => c.id === copySourceId)?.name ?? "jenjang lain";
    setMessage({
      type: "success",
      text: `Rubrik disalin dari "${sourceName}". Klik Simpan Rubrik untuk menerapkan.`,
    });
  }

  function updateSection(secIdx: number, patch: Partial<EditableSection>) {
    setSections((prev) =>
      prev.map((sec, i) => (i === secIdx ? { ...sec, ...patch } : sec))
    );
  }

  function addSection() {
    setSections((prev) => {
      const template = getLastTemplateItem(prev);
      return [
        ...prev,
        {
          id: makeUid("sec"),
          title: "",
          description: "",
          judgeAggregation: "SUM",
          items: [createItemFromTemplate(template)],
        },
      ];
    });
  }

  function removeSection(secIdx: number) {
    setSections((prev) => prev.filter((_, i) => i !== secIdx));
  }

  function addItem(secIdx: number) {
    setSections((prev) => {
      const template = getLastTemplateItem(prev, secIdx);
      return prev.map((sec, i) =>
        i === secIdx
          ? { ...sec, items: [...sec.items, createItemFromTemplate(template)] }
          : sec
      );
    });
  }

  function removeItem(secIdx: number, itemIdx: number) {
    setSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? { ...sec, items: sec.items.filter((_, j) => j !== itemIdx) }
          : sec
      )
    );
  }

  function updateItem(
    secIdx: number,
    itemIdx: number,
    patch: Partial<EditableSubCriterion>
  ) {
    setSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              items: sec.items.map((item, j) =>
                j === itemIdx ? { ...item, ...patch } : item
              ),
            }
          : sec
      )
    );
  }

  function addTier(secIdx: number, itemIdx: number) {
    setSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              items: sec.items.map((item, j) =>
                j === itemIdx
                  ? {
                      ...item,
                      tiers: [
                        ...item.tiers,
                        {
                          id: makeUid("tier"),
                          label: "",
                          valuesText: suggestNextTierValues(item.tiers),
                        },
                      ],
                    }
                  : item
              ),
            }
          : sec
      )
    );
  }

  function removeTier(secIdx: number, itemIdx: number, tierIdx: number) {
    setSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              items: sec.items.map((item, j) =>
                j === itemIdx
                  ? {
                      ...item,
                      tiers: item.tiers.filter((_, k) => k !== tierIdx),
                    }
                  : item
              ),
            }
          : sec
      )
    );
  }

  function updateTier(
    secIdx: number,
    itemIdx: number,
    tierIdx: number,
    patch: Partial<EditableTier>
  ) {
    setSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              items: sec.items.map((item, j) =>
                j === itemIdx
                  ? {
                      ...item,
                      tiers: item.tiers.map((tier, k) =>
                        k === tierIdx ? { ...tier, ...patch } : tier
                      ),
                    }
                  : item
              ),
            }
          : sec
      )
    );
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    startTransition(async () => {
      const targetKey = serializedKey;
      const reqId = ++saveRequestIdRef.current;
      const result = await saveCategoryRubricAction(
        eventId,
        activeCategoryId,
        serializedPayload
      );
      if (reqId !== saveRequestIdRef.current) return;
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        setAutoSaveState({
          status: "error",
          text: `Gagal simpan: ${result.error}`,
        });
        return;
      }

      lastSavedKeyRef.current = targetKey;
      setAutoSaveState({
        status: "saved",
        text: `Tersimpan pukul ${formatTimeHHMMSS(new Date())}`,
      });
      setMessage({
        type: "success",
        text: `Rubrik untuk jenjang "${activeCategory?.name ?? ""}" berhasil disimpan.`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
          <CardDescription>
            Setiap jenjang memiliki susunan kriteria dan bobot tersendiri.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const isActive = cat.id === activeCategoryId;
              return (
                <Button
                  key={cat.id}
                  asChild
                  variant={isActive ? "default" : "outline"}
                  size="sm"
                  className="gap-1.5"
                >
                  <Link href={`/events/${eventId}/rubric?categoryId=${cat.id}`}>
                    {cat.name}
                    <Badge
                      variant={isActive ? "secondary" : "outline"}
                      className="text-[10px]"
                    >
                      {cat.itemCount}
                    </Badge>
                  </Link>
                </Button>
              );
            })}
          </div>

          {copyableCategories.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-center">
              <span className="text-xs font-medium text-muted-foreground">
                Salin rubrik dari jenjang lain:
              </span>
              <select
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                disabled={isPending}
                className="flex h-8 rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none sm:w-48"
              >
                <option value="">-- Pilih sumber --</option>
                {copyableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.itemCount} item)
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={!copySourceId || isPending}
                onClick={handleCopyFromCategory}
              >
                <Copy className="size-3.5" />
                Salin
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">
                  Mode Perhitungan — {activeCategory?.name}
                </CardTitle>
                <Badge
                  variant="outline"
                  className={
                    autoSaveState.status === "saving"
                      ? "gap-1 border-[#2B468B]/40 bg-[#EEF2FA] text-[10px] text-[#2B468B]"
                      : autoSaveState.status === "saved"
                        ? "gap-1 border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700"
                        : autoSaveState.status === "waiting"
                          ? "gap-1 border-amber-200 bg-amber-50 text-[10px] text-amber-700"
                          : autoSaveState.status === "error"
                            ? "gap-1 border-destructive/40 bg-destructive/10 text-[10px] text-destructive"
                            : "gap-1 text-[10px] text-muted-foreground"
                  }
                >
                  {autoSaveState.status === "saving" ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : autoSaveState.status === "saved" ? (
                    <Check className="size-3" />
                  ) : autoSaveState.status === "waiting" ? (
                    <Clock className="size-3" />
                  ) : null}
                  {autoSaveState.status === "idle"
                    ? "Auto-save aktif"
                    : autoSaveState.status === "dirty"
                      ? "Menunggu simpan..."
                      : autoSaveState.status === "saving"
                        ? "Menyimpan..."
                        : autoSaveState.status === "saved"
                          ? "Tersimpan otomatis"
                          : autoSaveState.status === "waiting"
                            ? "Menunggu lengkap"
                            : "Gagal auto-save"}
                </Badge>
              </div>
              <CardDescription>
                Pilih pengali nilai (umum untuk LKBB/Paskibra) atau bobot
                persen (total wajib 100%).
              </CardDescription>
            </div>
            <div className="inline-flex shrink-0 self-start rounded-lg border bg-[#F8FAFC] p-1 sm:self-center">
              <Button
                type="button"
                size="sm"
                variant={weightMode === "MULTIPLIER" ? "default" : "ghost"}
                className="whitespace-nowrap px-3"
                onClick={() => setWeightMode("MULTIPLIER")}
                disabled={isPending}
              >
                Pengali Nilai
              </Button>
              <Button
                type="button"
                size="sm"
                variant={weightMode === "PERCENTAGE" ? "default" : "ghost"}
                className="whitespace-nowrap px-3"
                onClick={() => setWeightMode("PERCENTAGE")}
                disabled={isPending}
              >
                Bobot Persen (100%)
              </Button>
            </div>
          </CardHeader>
          {weightMode === "PERCENTAGE" ? (
            <CardContent className="space-y-2 pt-0">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Total bobot semua sub-kriteria
                </span>
                <Badge variant={isPercentageValid ? "default" : "destructive"}>
                  {totalWeight}% / 100%
                </Badge>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={
                    isPercentageValid
                      ? "h-full bg-emerald-600"
                      : totalWeight > 100
                        ? "h-full bg-destructive"
                        : "h-full bg-primary"
                  }
                  style={{ width: `${Math.min(100, Math.max(0, totalWeight))}%` }}
                />
              </div>
            </CardContent>
          ) : null}
          {otherCategories.length > 0 ? (
            <div className="flex flex-col gap-2 border-t bg-[#F8FAFC] px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Hemat waktu: salin semua kriteria &amp; sub-kriteria jenjang ini
                ke jenjang lain sekaligus.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0 gap-1.5 self-start border-[#2B468B]/40 bg-white text-[#2B468B] hover:bg-[#EEF2FA] sm:self-auto"
                onClick={openShareAllModal}
                disabled={isPending || !isPercentageValid}
              >
                <Copy className="size-3.5" />
                {otherCategories.length === 1
                  ? `Duplikasi Semua ke ${otherCategories[0].name}`
                  : "Duplikasi Semua ke Jenjang Lain"}
              </Button>
            </div>
          ) : null}
        </Card>

        {sections.map((section, secIdx) => (
          <Card key={section.id}>
            <CardHeader className="space-y-3 border-b bg-muted/20">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor={`sec-title-${section.id}`}>
                      Kriteria Utama #{secIdx + 1}
                    </Label>
                    <Input
                      id={`sec-title-${section.id}`}
                      placeholder="Contoh: Gerakan di Tempat"
                      value={section.title}
                      onChange={(e) =>
                        updateSection(secIdx, { title: e.target.value })
                      }
                      disabled={isPending}
                      required
                    />
                  </div>
                  <Input
                    placeholder="Keterangan singkat section (opsional)"
                    value={section.description}
                    onChange={(e) =>
                      updateSection(secIdx, { description: e.target.value })
                    }
                    disabled={isPending}
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-medium text-muted-foreground">
                      Perhitungan Multi-Juri:
                    </span>
                    <div className="inline-flex rounded-md border bg-white p-0.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          updateSection(secIdx, { judgeAggregation: "SUM" })
                        }
                        className={
                          section.judgeAggregation === "SUM"
                            ? "rounded px-2.5 py-1 text-xs font-semibold bg-[#2B468B] text-white"
                            : "rounded px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                        }
                      >
                        Jumlah (SUM)
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          updateSection(secIdx, { judgeAggregation: "AVG" })
                        }
                        className={
                          section.judgeAggregation === "AVG"
                            ? "rounded px-2.5 py-1 text-xs font-semibold bg-[#2B468B] text-white"
                            : "rounded px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                        }
                      >
                        Rata-rata (AVG)
                      </button>
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-6 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Hapus section ${secIdx + 1}`}
                  onClick={() => removeSection(secIdx)}
                  disabled={isPending || sections.length <= 1}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-4">
              {section.items.map((item, itemIdx) => (
                <div
                  key={item.id}
                  className="space-y-3 rounded-lg border bg-background p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-[1fr_110px_140px_auto] sm:items-start">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <Label htmlFor={`item-label-${item.id}`}>
                          Sub-Kriteria #{itemIdx + 1}
                        </Label>
                        <Input
                          id={`item-label-${item.id}`}
                          placeholder="Contoh: Posisi Sempurna"
                          value={item.label}
                          onChange={(e) =>
                            updateItem(secIdx, itemIdx, {
                              label: e.target.value,
                            })
                          }
                          disabled={isPending}
                          required
                        />
                      </div>
                      <Input
                        placeholder="Deskripsi penilaian (opsional)"
                        value={item.description}
                        onChange={(e) =>
                          updateItem(secIdx, itemIdx, {
                            description: e.target.value,
                          })
                        }
                        disabled={isPending}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor={`item-weight-${item.id}`}>
                        {weightMode === "PERCENTAGE" ? "Bobot (%)" : "Pengali (×)"}
                      </Label>
                      <Input
                        id={`item-weight-${item.id}`}
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="1000"
                        value={item.weight}
                        onChange={(e) =>
                          updateItem(secIdx, itemIdx, {
                            weight: e.target.value,
                          })
                        }
                        disabled={isPending}
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor={`item-type-${item.id}`}>Tipe Nilai</Label>
                      <select
                        id={`item-type-${item.id}`}
                        value={item.scoringType}
                        onChange={(e) =>
                          updateItem(secIdx, itemIdx, {
                            scoringType: e.target.value as RubricScoringType,
                          })
                        }
                        disabled={isPending}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                      >
                        <option value="TIERED">Predikat (Tiered)</option>
                        <option value="RANGE">Rentang (Range)</option>
                      </select>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="mt-6 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus sub-kriteria ${itemIdx + 1}`}
                      onClick={() => removeItem(secIdx, itemIdx)}
                      disabled={isPending || section.items.length <= 1}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>

                  {item.scoringType === "RANGE" ? (
                    <div className="grid max-w-xs grid-cols-2 gap-3 rounded-md bg-muted/40 p-3">
                      <div className="space-y-1">
                        <Label htmlFor={`min-${item.id}`} className="text-xs">
                          Nilai Min
                        </Label>
                        <Input
                          id={`min-${item.id}`}
                          type="number"
                          step="0.01"
                          min="0"
                          max="9999"
                          value={item.minScore}
                          onChange={(e) =>
                            updateItem(secIdx, itemIdx, {
                              minScore: e.target.value,
                            })
                          }
                          disabled={isPending}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`max-${item.id}`} className="text-xs">
                          Nilai Maks
                        </Label>
                        <Input
                          id={`max-${item.id}`}
                          type="number"
                          step="0.01"
                          min="1"
                          max="10000"
                          value={item.maxScore}
                          onChange={(e) =>
                            updateItem(secIdx, itemIdx, {
                              maxScore: e.target.value,
                            })
                          }
                          disabled={isPending}
                          required
                        />
                      </div>
                    </div>
                  ) : (
                    (() => {
                      const duplicateValues = getDuplicateTierValues(item.tiers);
                      return (
                        <div className="space-y-2 rounded-md bg-muted/40 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">
                              Grup Predikat &amp; Pilihan Angka (pisahkan dengan koma)
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 px-2 text-xs"
                              onClick={() => addTier(secIdx, itemIdx)}
                              disabled={isPending}
                            >
                              <Plus className="size-3" />
                              Predikat
                            </Button>
                          </div>

                          {item.tiers.map((tier, tierIdx) => {
                            const hasDup = parseValuesText(tier.valuesText).some(
                              (n) => duplicateValues.has(n)
                            );
                            return (
                              <div
                                key={tier.id}
                                className="grid gap-2 sm:grid-cols-[180px_1fr_auto] sm:items-center"
                              >
                                <Input
                                  placeholder="CUKUP / BAIK / SANGAT BAIK"
                                  value={tier.label}
                                  onChange={(e) =>
                                    updateTier(secIdx, itemIdx, tierIdx, {
                                      label: e.target.value,
                                    })
                                  }
                                  disabled={isPending}
                                  required
                                />
                                <Input
                                  placeholder="Contoh: 1, 2, 3"
                                  className={`font-mono text-sm ${
                                    hasDup
                                      ? "border-destructive focus-visible:ring-destructive"
                                      : ""
                                  }`}
                                  value={tier.valuesText}
                                  onChange={(e) =>
                                    updateTier(secIdx, itemIdx, tierIdx, {
                                      valuesText: e.target.value,
                                    })
                                  }
                                  disabled={isPending}
                                  required
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  aria-label="Hapus predikat"
                                  onClick={() =>
                                    removeTier(secIdx, itemIdx, tierIdx)
                                  }
                                  disabled={isPending || item.tiers.length <= 1}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            );
                          })}

                          {duplicateValues.size > 0 ? (
                            <p className="text-xs font-medium text-destructive">
                              Angka duplikat terdeteksi:{" "}
                              {Array.from(duplicateValues).join(", ")}. Setiap
                              angka hanya boleh ada di satu predikat.
                            </p>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              Menambah sub-kriteria baru otomatis menyalin grup
                              predikat di atas. Menambah predikat baru otomatis
                              melanjutkan angka tanpa duplikat.
                            </p>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => addItem(secIdx)}
                disabled={isPending}
              >
                <Plus className="size-4" />
                Tambah Sub-Kriteria
              </Button>
            </CardContent>
          </Card>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            className="gap-1.5"
            onClick={addSection}
            disabled={isPending}
          >
            <Plus className="size-4" />
            Tambah Kriteria Utama (Section)
          </Button>
        </div>

        <Card>
          <CardFooter className="flex flex-col items-stretch justify-between gap-3 pt-6 sm:flex-row sm:items-center">
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {autoSaveState.status === "saving" ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin text-[#2B468B]" />
                    <span className="text-[#2B468B]">{autoSaveState.text}</span>
                  </>
                ) : autoSaveState.status === "saved" ? (
                  <>
                    <Check className="size-3.5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {autoSaveState.text}
                    </span>
                  </>
                ) : autoSaveState.status === "waiting" ? (
                  <>
                    <Clock className="size-3.5 text-amber-600" />
                    <span className="text-amber-700 dark:text-amber-400">
                      Auto-save menunggu: {autoSaveState.text}
                    </span>
                  </>
                ) : autoSaveState.status === "error" ? (
                  <span className="text-destructive">{autoSaveState.text}</span>
                ) : autoSaveState.status === "dirty" ? (
                  <span className="text-muted-foreground">
                    {autoSaveState.text}
                  </span>
                ) : (
                  <>
                    <Check className="size-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      {autoSaveState.text} untuk jenjang{" "}
                      <strong className="text-foreground">
                        {activeCategory?.name}
                      </strong>
                    </span>
                  </>
                )}
              </div>

              {message ? (
                <p
                  role={message.type === "error" ? "alert" : "status"}
                  className={
                    message.type === "error"
                      ? "text-xs text-destructive"
                      : "text-xs text-emerald-700 dark:text-emerald-400"
                  }
                >
                  {message.text}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              disabled={isPending || !isPercentageValid}
              className="gap-1.5"
            >
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Rubrik"}
            </Button>
          </CardFooter>
        </Card>
      </form>

      {/* Dialog Duplikasi Semua Kriteria ke Jenjang Lain */}
      <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Duplikasi Semua ke Jenjang Lain</DialogTitle>
            <DialogDescription>
              Salin <strong>seluruh kriteria utama &amp; sub-kriteria</strong>{" "}
              dari <strong>{activeCategory?.name}</strong> beserta mode
              perhitungan, bobot, range, dan predikatnya ke jenjang yang Anda
              pilih. Jenjang tujuan yang sudah berisi rubrik akan diganti.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            {otherCategories.map((cat) => (
              <label
                key={cat.id}
                htmlFor={`share-cat-${cat.id}`}
                className="flex cursor-pointer items-center justify-between rounded-lg border bg-[#F8FAFC] px-3 py-2.5 text-sm hover:border-[#2B468B]/40"
              >
                <span className="flex items-center gap-2.5 font-medium">
                  <Checkbox
                    id={`share-cat-${cat.id}`}
                    checked={targetCatIds.includes(cat.id)}
                    onCheckedChange={() => toggleTargetCat(cat.id)}
                    disabled={isPending}
                  />
                  {cat.name}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {cat.itemCount > 0 ? `${cat.itemCount} item (akan diganti)` : "Kosong"}
                </Badge>
              </label>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShareModalOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending || targetCatIds.length === 0}
              onClick={handleConfirmShareAll}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Copy className="size-4" />
              {isPending
                ? "Menyalin..."
                : `Duplikasi ke ${targetCatIds.length} Jenjang`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
