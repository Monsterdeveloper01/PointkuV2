"use client";

import { useMemo, useState } from "react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import { Archive, Download, FileImage, FileText, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  preloadCertificateBackground,
  renderCertificatePdfBlob,
  renderCertificatePngBlob,
} from "@/modules/certificates/renderer";
import {
  extractCustomTokens,
  sanitizeZipFilename,
  type CertificateRecipient,
} from "@/modules/certificates/types";
import type { EditableTemplateData } from "./certificate-editor";

export function CertificateGenerator({
  templates,
  recipients,
  categories,
}: {
  templates: EditableTemplateData[];
  recipients: CertificateRecipient[];
  categories: { id: string; name: string }[];
}) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id ?? ""
  );
  const [filterCategoryId, setFilterCategoryId] = useState<string>("ALL");
  const [filterAward, setFilterAward] = useState<string>("ALL");
  const [bulkFormat, setBulkFormat] = useState<"pdf" | "png">("pdf");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [customValuesByRecipient, setCustomValuesByRecipient] = useState<
    Record<string, Record<string, string>>
  >({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null;

  const customTokens = useMemo(
    () => (activeTemplate ? extractCustomTokens(activeTemplate.elements) : []),
    [activeTemplate]
  );

  const eligibleRecipients = useMemo(() => {
    if (!activeTemplate) return [];
    return recipients.filter((r) => {
      if (
        activeTemplate.categoryId &&
        r.categoryId !== activeTemplate.categoryId
      ) {
        return false;
      }
      if (activeTemplate.targetType === "WINNERS" && !r.isWinner) return false;
      if (activeTemplate.targetType === "PARTICIPANTS" && r.isWinner) {
        return false;
      }
      return true;
    });
  }, [activeTemplate, recipients]);

  const awardOptions = useMemo(() => {
    const set = new Set(eligibleRecipients.map((r) => r.awardTitle));
    return Array.from(set);
  }, [eligibleRecipients]);

  const visibleRecipients = useMemo(() => {
    return eligibleRecipients.filter((r) => {
      if (filterCategoryId !== "ALL" && r.categoryId !== filterCategoryId) {
        return false;
      }
      if (filterAward !== "ALL" && r.awardTitle !== filterAward) return false;
      return true;
    });
  }, [eligibleRecipients, filterCategoryId, filterAward]);

  const effectiveSelected = useMemo(() => {
    if (selectedKeys.size === 0) return visibleRecipients;
    return visibleRecipients.filter((r) => selectedKeys.has(r.key));
  }, [visibleRecipients, selectedKeys]);

  function toggleOne(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAllVisible() {
    if (
      visibleRecipients.length > 0 &&
      visibleRecipients.every((r) => selectedKeys.has(r.key))
    ) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(visibleRecipients.map((r) => r.key)));
    }
  }

  function setCustomVal(recipientKey: string, token: string, value: string) {
    setCustomValuesByRecipient((prev) => ({
      ...prev,
      [recipientKey]: {
        ...(prev[recipientKey] ?? {}),
        [token]: value,
      },
    }));
  }

  function buildFilename(r: CertificateRecipient, ext: "pdf" | "png") {
    return `${sanitizeZipFilename(r.categoryName)}_${sanitizeZipFilename(r.awardTitle)}_${sanitizeZipFilename(r.participantName)}.${ext}`;
  }

  async function handleSingleDownload(
    r: CertificateRecipient,
    format: "pdf" | "png"
  ) {
    if (!activeTemplate) return;
    setBusyKey(`${r.key}:${format}`);
    setMessage(null);
    try {
      const renderFn =
        format === "pdf" ? renderCertificatePdfBlob : renderCertificatePngBlob;
      const blob = await renderFn({
        backgroundUrl: activeTemplate.backgroundUrl,
        canvasWidth: activeTemplate.canvasWidth,
        canvasHeight: activeTemplate.canvasHeight,
        elements: activeTemplate.elements,
        variables: r.variables,
        customValues: customValuesByRecipient[r.key] ?? {},
      });
      saveAs(blob, buildFilename(r, format));
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal membuat sertifikat.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleBulkZip() {
    if (!activeTemplate || effectiveSelected.length === 0) return;
    setMessage(null);
    setBulkProgress({ done: 0, total: effectiveSelected.length });

    try {
      const preloadedBg = await preloadCertificateBackground(
        activeTemplate.backgroundUrl
      );
      const zip = new JSZip();
      const usedNames = new Map<string, number>();
      const renderFn =
        bulkFormat === "pdf"
          ? renderCertificatePdfBlob
          : renderCertificatePngBlob;

      for (let i = 0; i < effectiveSelected.length; i++) {
        const r = effectiveSelected[i];
        const blob = await renderFn({
          backgroundUrl: activeTemplate.backgroundUrl,
          canvasWidth: activeTemplate.canvasWidth,
          canvasHeight: activeTemplate.canvasHeight,
          elements: activeTemplate.elements,
          variables: r.variables,
          customValues: customValuesByRecipient[r.key] ?? {},
          preloadedBg,
        });

        let fname = buildFilename(r, bulkFormat);
        const dupCount = usedNames.get(fname) ?? 0;
        if (dupCount > 0) {
          fname = fname.replace(`.${bulkFormat}`, `-${dupCount + 1}.${bulkFormat}`);
        }
        usedNames.set(buildFilename(r, bulkFormat), dupCount + 1);

        zip.file(fname, blob);
        setBulkProgress({ done: i + 1, total: effectiveSelected.length });
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      saveAs(
        zipBlob,
        `${sanitizeZipFilename(activeTemplate.name)}-${bulkFormat.toUpperCase()}.zip`
      );
      setMessage({
        type: "success",
        text: `${effectiveSelected.length} sertifikat berhasil digenerate & diunduh (.ZIP).`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal membuat arsip ZIP.",
      });
    } finally {
      setBulkProgress(null);
    }
  }

  if (templates.length === 0) {
    return (
      <Card className="bg-white">
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Belum ada template tersimpan. Buat dan simpan template terlebih dahulu
          di tab <strong>Template &amp; Editor</strong>.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Template Sertifikat</Label>
                <select
                  value={activeTemplate?.id ?? ""}
                  onChange={(e) => {
                    setSelectedTemplateId(e.target.value);
                    setSelectedKeys(new Set());
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id ?? ""}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Filter Jenjang</Label>
                <select
                  value={filterCategoryId}
                  onChange={(e) => setFilterCategoryId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                >
                  <option value="ALL">Semua Jenjang</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Filter Gelar</Label>
                <select
                  value={filterAward}
                  onChange={(e) => setFilterAward(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                >
                  <option value="ALL">Semua Gelar</option>
                  {awardOptions.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkFormat}
                onChange={(e) =>
                  setBulkFormat(e.target.value === "png" ? "png" : "pdf")
                }
                disabled={Boolean(bulkProgress)}
                className="flex h-9 rounded-md border border-input bg-background px-2.5 text-xs font-semibold shadow-xs outline-none"
              >
                <option value="pdf">Format ZIP: PDF</option>
                <option value="png">Format ZIP: PNG</option>
              </select>
              <Button
                type="button"
                disabled={
                  Boolean(bulkProgress) || effectiveSelected.length === 0
                }
                onClick={handleBulkZip}
                className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                {bulkProgress ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {bulkProgress.done}/{bulkProgress.total} sertifikat...
                  </>
                ) : (
                  <>
                    <Archive className="size-4" />
                    Generate &amp; Download Semua (.ZIP)
                  </>
                )}
              </Button>
            </div>
          </div>

          <CardDescription className="pt-2 text-xs">
            Dirender langsung di browser (client-side HTML5 Canvas) sehingga
            tidak membebani server.{" "}
            {selectedKeys.size > 0
              ? `${selectedKeys.size} penerima dipilih.`
              : `Semua ${visibleRecipients.length} penerima yang tampil akan di-generate.`}
          </CardDescription>
        </CardHeader>

        {bulkProgress ? (
          <div className="px-6 pb-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[#2B468B] transition-all"
                style={{
                  width: `${Math.round((bulkProgress.done / bulkProgress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null}

        {message ? (
          <div className="px-6 pb-4">
            <p
              className={
                message.type === "error"
                  ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  : "rounded-lg border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
              }
            >
              {message.text}
            </p>
          </div>
        ) : null}

        <CardContent>
          {visibleRecipients.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Tidak ada penerima yang cocok dengan target template atau filter.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-[#F8FAFC] text-left text-xs text-muted-foreground">
                    <th className="w-10 px-3 py-2.5">
                      <Checkbox
                        checked={
                          visibleRecipients.length > 0 &&
                          visibleRecipients.every((r) => selectedKeys.has(r.key))
                        }
                        onCheckedChange={toggleAllVisible}
                        aria-label="Pilih semua"
                      />
                    </th>
                    <th className="px-3 py-2.5 font-medium">Jenjang</th>
                    <th className="px-3 py-2.5 font-medium">Gelar</th>
                    <th className="px-3 py-2.5 font-medium">Peserta / Tim</th>
                    <th className="px-3 py-2.5 font-medium">Kode Verifikasi</th>
                    {customTokens.map((tok) => (
                      <th key={tok} className="px-3 py-2.5 font-medium">
                        {tok}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-medium">
                      Download
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleRecipients.map((r) => (
                    <tr key={r.key} className="hover:bg-[#F8FAFC]/60">
                      <td className="px-3 py-2">
                        <Checkbox
                          checked={selectedKeys.has(r.key)}
                          onCheckedChange={() => toggleOne(r.key)}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="text-[10px]">
                          {r.categoryName}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={r.isWinner ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {r.awardTitle}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-medium text-[#2B2F36]">
                        {r.participantName}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                        {r.certificateCode}
                      </td>
                      {customTokens.map((tok) => (
                        <td key={tok} className="px-3 py-2">
                          <Input
                            value={customValuesByRecipient[r.key]?.[tok] ?? ""}
                            onChange={(e) =>
                              setCustomVal(r.key, tok, e.target.value)
                            }
                            placeholder={tok}
                            className="h-7 min-w-[120px] text-xs"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2 text-xs"
                            disabled={
                              Boolean(bulkProgress) ||
                              busyKey === `${r.key}:pdf`
                            }
                            onClick={() => handleSingleDownload(r, "pdf")}
                          >
                            {busyKey === `${r.key}:pdf` ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <FileText className="size-3 text-[#D6000D]" />
                            )}
                            PDF
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2 text-xs"
                            disabled={
                              Boolean(bulkProgress) ||
                              busyKey === `${r.key}:png`
                            }
                            onClick={() => handleSingleDownload(r, "png")}
                          >
                            {busyKey === `${r.key}:png` ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <FileImage className="size-3 text-[#2B468B]" />
                            )}
                            PNG
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 rounded-lg border bg-[#F8FAFC] px-4 py-2.5 text-xs text-muted-foreground">
        <Download className="size-4 shrink-0 text-[#2B468B]" />
        QR Code pada sertifikat mengarah otomatis ke halaman publik{" "}
        <code className="rounded bg-white px-1.5 py-0.5 text-[#2B468B]">
          https://pointku.my.id/verify/[kode_sertifikat]
        </code>
      </div>
    </div>
  );
}
