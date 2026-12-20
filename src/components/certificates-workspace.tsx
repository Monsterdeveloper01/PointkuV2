"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Palette, Plus, Trash2 } from "lucide-react";
import { deleteCertificateTemplateAction } from "@/app/events/[id]/certificates/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import type { CertificateRecipient } from "@/modules/certificates/types";
import {
  CertificateEditor,
  type EditableTemplateData,
} from "./certificate-editor";
import { CertificateGenerator } from "./certificate-generator";

function makeBlankTemplate(): EditableTemplateData {
  return {
    id: null,
    name: "Template Baru",
    categoryId: null,
    targetType: "ALL",
    backgroundUrl: "",
    canvasWidth: 1920,
    canvasHeight: 1357,
    elements: [],
  };
}

export function CertificatesWorkspace({
  eventId,
  categories,
  templates,
  recipients,
}: {
  eventId: string;
  categories: { id: string; name: string }[];
  templates: EditableTemplateData[];
  recipients: CertificateRecipient[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"editor" | "generate">(
    templates.length > 0 ? "editor" : "editor"
  );
  const [editingTemplate, setEditingTemplate] = useState<EditableTemplateData>(
    templates[0] ?? makeBlankTemplate()
  );
  const [editorKey, setEditorKey] = useState(0);
  const [deleteTarget, setDeleteTarget] =
    useState<EditableTemplateData | null>(null);

  function openTemplate(tpl: EditableTemplateData) {
    setEditingTemplate(tpl);
    setEditorKey((k) => k + 1);
    setTab("editor");
  }

  function handleConfirmDelete() {
    if (!deleteTarget?.id) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    startTransition(async () => {
      await deleteCertificateTemplateAction(eventId, targetId);
      if (editingTemplate.id === targetId) {
        setEditingTemplate(makeBlankTemplate());
        setEditorKey((k) => k + 1);
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("editor")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "editor"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Palette className="size-4" />
            Template &amp; Editor
          </button>
          <button
            type="button"
            onClick={() => setTab("generate")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "generate"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Download className="size-4" />
            Generate &amp; Download
            <Badge
              variant={tab === "generate" ? "secondary" : "outline"}
              className="text-[10px] tabular-nums"
            >
              {templates.length}
            </Badge>
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5 bg-white"
          onClick={() => openTemplate(makeBlankTemplate())}
        >
          <Plus className="size-4" />
          Template Baru
        </Button>
      </div>

      {/* Saved Template Switcher */}
      {templates.length > 0 && tab === "editor" ? (
        <Card className="bg-white">
          <CardContent className="flex flex-wrap items-center gap-2 py-3">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">
              Template Tersimpan:
            </span>
            {templates.map((tpl) => {
              const active = tpl.id === editingTemplate.id;
              return (
                <div
                  key={tpl.id}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs",
                    active
                      ? "border-[#2B468B] bg-[#EEF2FA] font-semibold text-[#2B468B]"
                      : "bg-[#F8FAFC] text-[#2B2F36]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openTemplate(tpl)}
                    className="hover:underline"
                  >
                    {tpl.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(tpl)}
                    disabled={isPending}
                    aria-label={`Hapus ${tpl.name}`}
                    className="ml-1 rounded p-0.5 text-destructive/70 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {tab === "editor" ? (
        <CertificateEditor
          key={editorKey}
          eventId={eventId}
          categories={categories}
          recipients={recipients}
          initialTemplate={editingTemplate}
        />
      ) : (
        <CertificateGenerator
          templates={templates}
          recipients={recipients}
          categories={categories}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Template Sertifikat?"
        description={`Template "${deleteTarget?.name ?? ""}" akan dihapus permanen. Data peserta dan juara tidak terpengaruh.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
