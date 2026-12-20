"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Layers,
  Minus,
  Plus,
  Radio,
  Save,
  Settings2,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import {
  advanceGroupsToKnockoutAction,
  assignTeamToGroupAction,
  assignTeamsRandomlyToGroupsAction,
  createTournamentGroupAction,
  deleteTournamentGroupAction,
  generateGroupScheduleAction,
  saveGroupMatchScoreAction,
  saveTournamentSettingsAction,
} from "@/app/events/[id]/bracket/group-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  GroupStandingRow,
  TournamentFormat,
} from "@/modules/bracket/group-stage";

export interface TournamentGroupTeamView {
  id: string;
  code: string;
  name: string;
}

export interface TournamentGroupView {
  id: string;
  name: string;
  sortOrder: number;
  teams: TournamentGroupTeamView[];
}

export interface TournamentGroupMatchView {
  id: string;
  groupId: string | null;
  round: number;
  matchOrder: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  isDraw: boolean;
  status: string;
  winnerId: string | null;
}

export interface TournamentSettingsView {
  tournamentFormat: TournamentFormat;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  advancePerGroup: number;
}

type PendingConfirm =
  | { kind: "delete-group"; groupId: string; groupName: string }
  | { kind: "random-groups"; groupCount: number }
  | { kind: "generate-schedule"; doubleRound: boolean }
  | { kind: "advance-knockout" }
  | null;

const FORMAT_LABELS: Record<TournamentFormat, string> = {
  KNOCKOUT: "Gugur Langsung",
  ROUND_ROBIN: "Liga Round-Robin",
  GROUP_KNOCKOUT: "Fase Grup → Gugur",
};

export function TournamentGroupManager({
  eventId,
  categoryId,
  categoryName,
  settings,
  participants,
  groups,
  groupMatches,
  standingsByGroup,
}: {
  eventId: string;
  categoryId: string;
  categoryName: string;
  settings: TournamentSettingsView;
  participants: TournamentGroupTeamView[];
  groups: TournamentGroupView[];
  groupMatches: TournamentGroupMatchView[];
  standingsByGroup: Record<string, GroupStandingRow[]>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Settings form state
  const [tournamentFormat, setTournamentFormat] = useState<TournamentFormat>(
    settings.tournamentFormat
  );
  const [pointsWin, setPointsWin] = useState(String(settings.pointsWin));
  const [pointsDraw, setPointsDraw] = useState(String(settings.pointsDraw));
  const [pointsLoss, setPointsLoss] = useState(String(settings.pointsLoss));
  const [advancePerGroup, setAdvancePerGroup] = useState(
    String(settings.advancePerGroup)
  );

  // Group setup state
  const [newGroupName, setNewGroupName] = useState("");
  const [randomGroupCount, setRandomGroupCount] = useState(
    String(Math.max(2, Math.min(4, groups.length || 2)))
  );
  const [doubleRound, setDoubleRound] = useState(false);
  const [matchGroupFilter, setMatchGroupFilter] = useState<string>("ALL");

  // Score drafts
  const [scoreDrafts, setScoreDrafts] = useState<
    Record<string, { a: string; b: string }>
  >({});

  // Confirm modal & feedback
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
    showBracketLink?: boolean;
  } | null>(null);

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const assignedTeamIds = new Set(
    groups.flatMap((g) => g.teams.map((t) => t.id))
  );
  const unassignedParticipants = participants.filter(
    (p) => !assignedTeamIds.has(p.id)
  );

  const filteredMatches =
    matchGroupFilter === "ALL"
      ? groupMatches
      : groupMatches.filter((m) => m.groupId === matchGroupFilter);

  const finishedMatchCount = groupMatches.filter(
    (m) => m.status === "FINISHED"
  ).length;
  const liveMatchCount = groupMatches.filter((m) => m.status === "LIVE").length;

  function getScoreDraft(m: TournamentGroupMatchView) {
    return (
      scoreDrafts[m.id] ?? {
        a: String(m.scoreA ?? 0),
        b: String(m.scoreB ?? 0),
      }
    );
  }

  function setScoreDraft(
    m: TournamentGroupMatchView,
    side: "a" | "b",
    value: string
  ) {
    const cur = getScoreDraft(m);
    setScoreDrafts((prev) => ({
      ...prev,
      [m.id]: { ...cur, [side]: value },
    }));
  }

  function adjustScore(
    m: TournamentGroupMatchView,
    side: "a" | "b",
    delta: number
  ) {
    const cur = getScoreDraft(m);
    const next = Math.max(0, Math.min(9999, (Number(cur[side]) || 0) + delta));
    setScoreDraft(m, side, String(next));
  }

  function handleSaveSettings() {
    setMessage(null);
    startTransition(async () => {
      const res = await saveTournamentSettingsAction(eventId, categoryId, {
        tournamentFormat,
        pointsWin: Number(pointsWin) || 0,
        pointsDraw: Number(pointsDraw) || 0,
        pointsLoss: Number(pointsLoss) || 0,
        advancePerGroup: Math.max(1, Number(advancePerGroup) || 1),
      });
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Pengaturan turnamen (${FORMAT_LABELS[tournamentFormat]}) berhasil disimpan.`,
      });
      router.refresh();
    });
  }

  function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    setMessage(null);
    startTransition(async () => {
      const res = await createTournamentGroupAction(
        eventId,
        categoryId,
        trimmed
      );
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setNewGroupName("");
      setMessage({ type: "success", text: `Grup "${trimmed}" ditambahkan.` });
      router.refresh();
    });
  }

  function executeDeleteGroup(groupId: string, groupName: string) {
    setMessage(null);
    startTransition(async () => {
      const res = await deleteTournamentGroupAction(eventId, groupId);
      setPendingConfirm(null);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      if (matchGroupFilter === groupId) setMatchGroupFilter("ALL");
      setMessage({ type: "success", text: `Grup "${groupName}" dihapus.` });
      router.refresh();
    });
  }

  function handleAssignTeam(groupId: string | null, participantId: string) {
    setMessage(null);
    startTransition(async () => {
      const res = await assignTeamToGroupAction(
        eventId,
        categoryId,
        groupId,
        participantId
      );
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      router.refresh();
    });
  }

  function executeRandomAssign(groupCount: number) {
    setMessage(null);
    startTransition(async () => {
      const res = await assignTeamsRandomlyToGroupsAction(
        eventId,
        categoryId,
        groupCount
      );
      setPendingConfirm(null);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMatchGroupFilter("ALL");
      setMessage({
        type: "success",
        text: `${participants.length} peserta berhasil dibagi acak ke ${res.groupCount} grup.`,
      });
      router.refresh();
    });
  }

  function handleRandomAssignClick() {
    const count = Math.max(1, Number(randomGroupCount) || 2);
    if (groups.length > 0 || groupMatches.length > 0) {
      setPendingConfirm({ kind: "random-groups", groupCount: count });
      return;
    }
    executeRandomAssign(count);
  }

  function executeGenerateSchedule(useDoubleRound: boolean) {
    setMessage(null);
    startTransition(async () => {
      const res = await generateGroupScheduleAction(
        eventId,
        categoryId,
        useDoubleRound
      );
      setPendingConfirm(null);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Jadwal pertandingan grup berhasil dibuat (${res.matchCount} laga${useDoubleRound ? ", 2x home-away" : ""}).`,
      });
      router.refresh();
    });
  }

  function handleGenerateScheduleClick() {
    if (groupMatches.length > 0) {
      setPendingConfirm({ kind: "generate-schedule", doubleRound });
      return;
    }
    executeGenerateSchedule(doubleRound);
  }

  function handleSaveMatchScore(
    m: TournamentGroupMatchView,
    status: "LIVE" | "FINISHED"
  ) {
    const draft = getScoreDraft(m);
    const scoreA = Math.max(0, Math.min(9999, Number(draft.a) || 0));
    const scoreB = Math.max(0, Math.min(9999, Number(draft.b) || 0));
    setMessage(null);
    startTransition(async () => {
      const res = await saveGroupMatchScoreAction(
        eventId,
        m.id,
        scoreA,
        scoreB,
        status
      );
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      const statusText =
        status === "LIVE"
          ? "disimpan sebagai LIVE"
          : scoreA === scoreB
            ? "selesai (SERI)"
            : "selesai & klasemen diperbarui";
      setMessage({
        type: "success",
        text: `Skor laga R${m.round} #${m.matchOrder} (${scoreA}–${scoreB}) ${statusText}.`,
      });
      router.refresh();
    });
  }

  function executeAdvanceKnockout() {
    setMessage(null);
    startTransition(async () => {
      const res = await advanceGroupsToKnockoutAction(eventId, categoryId);
      setPendingConfirm(null);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `${res.qualifiedCount} tim lolos berhasil dikirim ke Bagan Gugur (${res.matchCount} pertandingan dibuat).`,
        showBracketLink: true,
      });
      router.refresh();
    });
  }

  const groupNameMap = new Map(groups.map((g) => [g.id, g.name]));
  const advanceCount = Math.max(1, Number(advancePerGroup) || settings.advancePerGroup);
  const showQualifyHighlight = tournamentFormat === "GROUP_KNOCKOUT";

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {message ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === "error"
              ? "border-[#FECACA] bg-[#FEF2F2] text-[#D6000D]"
              : "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
          }`}
        >
          <span>{message.text}</span>
          {message.showBracketLink ? (
            <Button
              asChild
              size="sm"
              className="h-8 gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Link
                href={`/events/${eventId}/bracket?categoryId=${categoryId}&tab=bracket`}
              >
                Buka Bagan Gugur
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* 1. Tournament Settings Bar */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
              <Settings2 className="size-4 text-[#2B468B]" />
              Pengaturan Format &amp; Poin — {categoryName}
            </CardTitle>
            <CardDescription>
              Atur sistem kompetisi, bobot poin klasemen, dan jumlah tim yang
              lolos dari setiap grup.
            </CardDescription>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="gap-1.5 self-start sm:self-auto"
          >
            <Link
              href={`/events/${eventId}/bracket/view?categoryId=${categoryId}`}
              target="_blank"
              rel="noreferrer"
            >
              Tampilan Publik
              <ExternalLink className="size-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
              <Label
                htmlFor="tournament-format"
                className="text-xs font-semibold text-[#2B2F36]"
              >
                Format Turnamen
              </Label>
              <select
                id="tournament-format"
                value={tournamentFormat}
                onChange={(e) =>
                  setTournamentFormat(e.target.value as TournamentFormat)
                }
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm text-[#2B2F36] shadow-xs focus-visible:border-[#2B468B] focus-visible:ring-2 focus-visible:ring-[#2B468B]/20 focus-visible:outline-none"
              >
                <option value="KNOCKOUT">Gugur Langsung (Knockout)</option>
                <option value="ROUND_ROBIN">Liga Round-Robin</option>
                <option value="GROUP_KNOCKOUT">Fase Grup → Gugur</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="points-win"
                className="text-xs font-semibold text-[#2B2F36]"
              >
                Poin Menang
              </Label>
              <Input
                id="points-win"
                type="number"
                value={pointsWin}
                onChange={(e) => setPointsWin(e.target.value)}
                disabled={isPending}
                className="h-9 tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="points-draw"
                className="text-xs font-semibold text-[#2B2F36]"
              >
                Poin Seri
              </Label>
              <Input
                id="points-draw"
                type="number"
                value={pointsDraw}
                onChange={(e) => setPointsDraw(e.target.value)}
                disabled={isPending}
                className="h-9 tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="points-loss"
                className="text-xs font-semibold text-[#2B2F36]"
              >
                Poin Kalah
              </Label>
              <Input
                id="points-loss"
                type="number"
                value={pointsLoss}
                onChange={(e) => setPointsLoss(e.target.value)}
                disabled={isPending}
                className="h-9 tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="advance-per-group"
                className="text-xs font-semibold text-[#2B2F36]"
              >
                Lolos / Grup
              </Label>
              <div className="flex gap-2">
                <Input
                  id="advance-per-group"
                  type="number"
                  min={1}
                  max={16}
                  value={advancePerGroup}
                  onChange={(e) => setAdvancePerGroup(e.target.value)}
                  disabled={isPending || tournamentFormat !== "GROUP_KNOCKOUT"}
                  className="h-9 tabular-nums"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleSaveSettings}
                  className="h-9 shrink-0 gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                >
                  <Save className="size-3.5" />
                  Simpan
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Group Setup & Quick Actions */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
            <Layers className="size-4 text-[#2B468B]" />
            Setup Grup &amp; Pembagian Tim
          </CardTitle>
          <CardDescription>
            Buat grup manual atau bagi {participants.length} tim secara acak,
            atur penempatan tim, lalu generate jadwal round-robin otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Action Toolbar */}
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 lg:grid-cols-12 lg:items-end">
            {/* Manual Add Group */}
            <form
              onSubmit={handleCreateGroup}
              className="flex items-end gap-2 lg:col-span-4"
            >
              <div className="flex-1 space-y-1">
                <Label
                  htmlFor="new-group-name"
                  className="text-xs font-medium text-slate-600"
                >
                  Tambah Grup Manual
                </Label>
                <Input
                  id="new-group-name"
                  placeholder="Misal: Grup A"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  disabled={isPending}
                  className="h-9 bg-white"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={isPending || !newGroupName.trim()}
                className="h-9 shrink-0 gap-1 border-[#2B468B]/30 text-[#2B468B] hover:bg-[#2B468B]/5"
              >
                <Plus className="size-3.5" />
                Tambah
              </Button>
            </form>

            {/* Random Divide */}
            <div className="flex items-end gap-2 lg:col-span-4">
              <div className="w-28 space-y-1">
                <Label
                  htmlFor="random-group-count"
                  className="text-xs font-medium text-slate-600"
                >
                  Jumlah Grup
                </Label>
                <select
                  id="random-group-count"
                  value={randomGroupCount}
                  onChange={(e) => setRandomGroupCount(e.target.value)}
                  disabled={isPending}
                  className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-[#2B2F36]"
                >
                  {[2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Grup
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending || participants.length < 2}
                onClick={handleRandomAssignClick}
                className="h-9 flex-1 gap-1.5 bg-white"
              >
                <Shuffle className="size-3.5 text-[#2B468B]" />
                Bagi Grup Acak
              </Button>
            </div>

            {/* Generate Schedule */}
            <div className="flex flex-wrap items-end gap-2 lg:col-span-4 lg:justify-end">
              <div className="flex h-9 items-center rounded-md border border-slate-200 bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDoubleRound(false)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    !doubleRound
                      ? "bg-[#2B468B] text-white"
                      : "text-slate-600 hover:text-[#2B2F36]"
                  }`}
                >
                  1x Temu
                </button>
                <button
                  type="button"
                  onClick={() => setDoubleRound(true)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    doubleRound
                      ? "bg-[#2B468B] text-white"
                      : "text-slate-600 hover:text-[#2B2F36]"
                  }`}
                >
                  2x (Home-Away)
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isPending || groups.length === 0}
                onClick={handleGenerateScheduleClick}
                className="h-9 gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <CalendarClock className="size-3.5" />
                Buat Jadwal Grup
              </Button>
            </div>
          </div>

          {/* Send Qualified Teams CTA */}
          {settings.tournamentFormat === "GROUP_KNOCKOUT" ||
          tournamentFormat === "GROUP_KNOCKOUT" ? (
            <div className="flex flex-col gap-3 rounded-xl border border-[#2B468B]/20 bg-[#2B468B]/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#2B2F36]">
                  Lanjut ke Babak Gugur (Knockout)
                </p>
                <p className="text-xs text-slate-600">
                  Kirim {advanceCount} tim teratas dari masing-masing grup
                  dengan seeding silang otomatis ke bagan gugur.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isPending || groups.length === 0}
                onClick={() => setPendingConfirm({ kind: "advance-knockout" })}
                className="shrink-0 gap-1.5 bg-[#D6000D] text-white hover:bg-[#B91C1C]"
              >
                <Trophy className="size-3.5" />
                Kirim Tim Lolos ke Bracket
              </Button>
            </div>
          ) : null}

          {/* Group Assignment Cards */}
          {groups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-8 text-center text-sm text-slate-500">
              Belum ada grup dibuat. Tambahkan grup manual atau klik{" "}
              <strong className="text-[#2B2F36]">Bagi Grup Acak</strong> untuk
              memulai cepat.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="flex flex-col rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#2B2F36]">
                        {group.name}
                      </span>
                      <Badge variant="outline" className="bg-white text-[11px]">
                        {group.teams.length} tim
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isPending}
                      onClick={() =>
                        setPendingConfirm({
                          kind: "delete-group",
                          groupId: group.id,
                          groupName: group.name,
                        })
                      }
                      className="size-7 text-slate-400 hover:bg-[#FEF2F2] hover:text-[#D6000D]"
                      title={`Hapus ${group.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <div className="flex-1 divide-y divide-slate-100 p-2">
                    {group.teams.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-slate-400">
                        Belum ada tim di grup ini.
                      </p>
                    ) : (
                      group.teams.map((team) => (
                        <div
                          key={team.id}
                          className="flex items-center justify-between gap-2 px-1.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#2B2F36]">
                              {team.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {team.code}
                            </p>
                          </div>
                          <select
                            aria-label={`Pindahkan ${team.name}`}
                            value={group.id}
                            disabled={isPending}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleAssignTeam(
                                val === "__NONE__" ? null : val,
                                team.id
                              );
                            }}
                            className="h-7 max-w-[120px] rounded border border-slate-200 bg-white px-1.5 text-[11px] text-slate-700"
                          >
                            {groups.map((target) => (
                              <option key={target.id} value={target.id}>
                                {target.name}
                              </option>
                            ))}
                            <option value="__NONE__">Keluarkan</option>
                          </select>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Unassigned Participants */}
          {unassignedParticipants.length > 0 && groups.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Users className="size-3.5" />
                Tim Belum Masuk Grup ({unassignedParticipants.length})
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {unassignedParticipants.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#2B2F36]">
                        {p.name}
                      </p>
                      <p className="text-[10px] text-slate-500">{p.code}</p>
                    </div>
                    <select
                      aria-label={`Masukkan ${p.name} ke grup`}
                      defaultValue=""
                      disabled={isPending}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        handleAssignTeam(e.target.value, p.id);
                      }}
                      className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px] text-slate-700"
                    >
                      <option value="">Pilih grup...</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* 3. Live Standings Tables */}
      {groups.length > 0 ? (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
              <Trophy className="size-4 text-[#2B468B]" />
              Klasemen Langsung (Live Standings)
            </CardTitle>
            <CardDescription>
              Diurutkan otomatis berdasarkan Poin (PTS), Selisih Gol/Skor (GD),
              dan Gol/Skor Cetak (GF).
              {showQualifyHighlight
                ? ` Baris hijau menandakan ${advanceCount} besar yang lolos ke bagan gugur.`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 xl:grid-cols-2">
            {groups.map((group) => {
              const rows = standingsByGroup[group.id] ?? [];
              return (
                <div
                  key={group.id}
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 bg-[#2B468B] px-3.5 py-2 text-white">
                    <span className="text-sm font-bold">{group.name}</span>
                    <span className="text-[11px] text-white/80">
                      {rows.length} tim
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        <tr>
                          <th className="w-8 px-2.5 py-2 text-center">#</th>
                          <th className="px-2.5 py-2">Tim</th>
                          <th className="px-1.5 py-2 text-center">MP</th>
                          <th className="px-1.5 py-2 text-center">W</th>
                          <th className="px-1.5 py-2 text-center">D</th>
                          <th className="px-1.5 py-2 text-center">L</th>
                          <th className="px-1.5 py-2 text-center">GF</th>
                          <th className="px-1.5 py-2 text-center">GA</th>
                          <th className="px-1.5 py-2 text-center">GD</th>
                          <th className="px-2.5 py-2 text-center font-bold text-[#2B468B]">
                            PTS
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={10}
                              className="px-3 py-5 text-center text-slate-400"
                            >
                              Belum ada tim di {group.name}.
                            </td>
                          </tr>
                        ) : (
                          rows.map((row) => {
                            const qualifies =
                              showQualifyHighlight && row.rank <= advanceCount;
                            return (
                              <tr
                                key={row.participantId}
                                className={
                                  qualifies
                                    ? "bg-emerald-50/70"
                                    : "hover:bg-slate-50"
                                }
                              >
                                <td className="px-2.5 py-2 text-center font-bold tabular-nums text-[#2B2F36]">
                                  {row.rank}
                                </td>
                                <td className="px-2.5 py-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate font-semibold text-[#2B2F36]">
                                      {row.name}
                                    </span>
                                    {qualifies ? (
                                      <span className="shrink-0 rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-bold uppercase text-emerald-700">
                                        Lolos
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {row.code}
                                  </div>
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums">
                                  {row.mp}
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums text-emerald-700">
                                  {row.w}
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums text-slate-500">
                                  {row.d}
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums text-[#D6000D]">
                                  {row.l}
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums">
                                  {row.gf}
                                </td>
                                <td className="px-1.5 py-2 text-center tabular-nums">
                                  {row.ga}
                                </td>
                                <td className="px-1.5 py-2 text-center font-medium tabular-nums">
                                  {row.gd > 0 ? `+${row.gd}` : row.gd}
                                </td>
                                <td className="px-2.5 py-2 text-center font-bold tabular-nums text-[#2B468B]">
                                  {row.pts}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* 4. Group Matches List with Inline Quick Score */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
              <CalendarClock className="size-4 text-[#2B468B]" />
              Jadwal &amp; Skor Pertandingan Grup
            </CardTitle>
            <CardDescription>
              {groupMatches.length === 0
                ? "Belum ada jadwal pertandingan grup. Klik Buat Jadwal Grup di atas."
                : `${finishedMatchCount}/${groupMatches.length} selesai${liveMatchCount > 0 ? ` • ${liveMatchCount} sedang LIVE` : ""}. Skor seri diizinkan pada fase grup.`}
            </CardDescription>
          </div>
          {groups.length > 1 && groupMatches.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={matchGroupFilter === "ALL" ? "default" : "outline"}
                onClick={() => setMatchGroupFilter("ALL")}
                className={
                  matchGroupFilter === "ALL"
                    ? "h-8 bg-[#2B468B] text-xs text-white hover:bg-[#233A73]"
                    : "h-8 text-xs"
                }
              >
                Semua Grup
              </Button>
              {groups.map((g) => (
                <Button
                  key={g.id}
                  type="button"
                  size="sm"
                  variant={matchGroupFilter === g.id ? "default" : "outline"}
                  onClick={() => setMatchGroupFilter(g.id)}
                  className={
                    matchGroupFilter === g.id
                      ? "h-8 bg-[#2B468B] text-xs text-white hover:bg-[#233A73]"
                      : "h-8 text-xs"
                  }
                >
                  {g.name}
                </Button>
              ))}
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {filteredMatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-8 text-center text-sm text-slate-500">
              Belum ada pertandingan untuk ditampilkan.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredMatches.map((m) => {
                const teamA = m.participantAId
                  ? participantMap.get(m.participantAId)
                  : null;
                const teamB = m.participantBId
                  ? participantMap.get(m.participantBId)
                  : null;
                const draft = getScoreDraft(m);
                const gName = m.groupId ? groupNameMap.get(m.groupId) : null;
                const isFinished = m.status === "FINISHED";
                const isLive = m.status === "LIVE";

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3 transition-colors lg:flex-row lg:items-center lg:justify-between ${
                      isLive
                        ? "border-[#D6000D]/40 bg-[#FEF2F2]/40"
                        : isFinished
                          ? "border-emerald-200 bg-emerald-50/30"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-2 lg:w-44 lg:shrink-0">
                      {gName ? (
                        <Badge
                          variant="outline"
                          className="border-[#2B468B]/30 bg-[#2B468B]/5 text-[11px] font-semibold text-[#2B468B]"
                        >
                          {gName}
                        </Badge>
                      ) : null}
                      <span className="text-xs font-medium text-slate-500">
                        R{m.round} • #{m.matchOrder}
                      </span>
                      {isLive ? (
                        <Badge className="gap-1 bg-[#D6000D] text-[10px] text-white">
                          <Radio className="size-3" />
                          LIVE
                        </Badge>
                      ) : isFinished ? (
                        <Badge className="gap-1 bg-emerald-600 text-[10px] text-white">
                          <CheckCircle2 className="size-3" />
                          {m.isDraw ? "SERI" : "SELESAI"}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] text-slate-500"
                        >
                          Menunggu
                        </Badge>
                      )}
                    </div>

                    {/* Scoreboard */}
                    <div className="flex flex-1 flex-wrap items-center justify-center gap-2 sm:flex-nowrap">
                      <div className="min-w-[120px] flex-1 text-left sm:text-right">
                        <p className="truncate text-sm font-bold text-[#2B2F36]">
                          {teamA?.name ?? "TBD"}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {teamA?.code ?? "-"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => adjustScore(m, "a", -1)}
                          className="flex size-7 items-center justify-center rounded border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="size-3" />
                        </button>
                        <Input
                          type="number"
                          min={0}
                          max={9999}
                          aria-label={`Skor ${teamA?.name ?? "Tim A"}`}
                          value={draft.a}
                          onChange={(e) => setScoreDraft(m, "a", e.target.value)}
                          disabled={isPending}
                          className="h-8 w-14 text-center text-sm font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => adjustScore(m, "a", 1)}
                          className="flex size-7 items-center justify-center rounded border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>

                      <span className="px-1 text-xs font-bold text-slate-400">
                        VS
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => adjustScore(m, "b", -1)}
                          className="flex size-7 items-center justify-center rounded border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="size-3" />
                        </button>
                        <Input
                          type="number"
                          min={0}
                          max={9999}
                          aria-label={`Skor ${teamB?.name ?? "Tim B"}`}
                          value={draft.b}
                          onChange={(e) => setScoreDraft(m, "b", e.target.value)}
                          disabled={isPending}
                          className="h-8 w-14 text-center text-sm font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => adjustScore(m, "b", 1)}
                          className="flex size-7 items-center justify-center rounded border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>

                      <div className="min-w-[120px] flex-1 text-left">
                        <p className="truncate text-sm font-bold text-[#2B2F36]">
                          {teamB?.name ?? "TBD"}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {teamB?.code ?? "-"}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleSaveMatchScore(m, "LIVE")}
                        className="h-8 gap-1 border-[#2B468B]/30 text-xs text-[#2B468B] hover:bg-[#2B468B]/5"
                      >
                        <Radio className="size-3" />
                        Simpan Live
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleSaveMatchScore(m, "FINISHED")}
                        className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="size-3" />
                        Selesai
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ConfirmDialog for destructive/replace actions */}
      <ConfirmDialog
        open={pendingConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setPendingConfirm(null);
        }}
        loading={isPending}
        destructive={
          pendingConfirm?.kind === "delete-group" ||
          pendingConfirm?.kind === "random-groups" ||
          pendingConfirm?.kind === "generate-schedule"
        }
        title={
          pendingConfirm?.kind === "delete-group"
            ? `Hapus ${pendingConfirm.groupName}?`
            : pendingConfirm?.kind === "random-groups"
              ? "Bagi Ulang Grup Secara Acak?"
              : pendingConfirm?.kind === "generate-schedule"
                ? "Buat Ulang Jadwal Grup?"
                : "Kirim Tim Lolos ke Bagan Gugur?"
        }
        description={
          pendingConfirm?.kind === "delete-group"
            ? `Grup "${pendingConfirm.groupName}" akan dihapus beserta penempatan tim di dalamnya. Pertandingan grup yang sudah ada tidak terhapus otomatis kecuali Anda membuat ulang jadwal.`
            : pendingConfirm?.kind === "random-groups"
              ? `Semua grup dan jadwal pertandingan grup yang ada di jenjang ${categoryName} akan diganti dengan ${pendingConfirm.groupCount} grup baru yang diisi secara acak.`
              : pendingConfirm?.kind === "generate-schedule"
                ? `Jadwal pertandingan grup yang sudah ada di jenjang ${categoryName} (beserta skornya) akan dihapus dan dibuat ulang (${pendingConfirm.doubleRound ? "2x home-away" : "1x temu"}).`
                : `${advanceCount} tim teratas dari tiap grup akan dimasukkan ke Bagan Gugur (Knockout) dengan seeding silang otomatis. Bagan gugur lama pada jenjang ini akan diganti.`
        }
        confirmLabel={
          pendingConfirm?.kind === "delete-group"
            ? "Ya, Hapus Grup"
            : pendingConfirm?.kind === "random-groups"
              ? "Ya, Bagi Acak"
              : pendingConfirm?.kind === "generate-schedule"
                ? "Ya, Buat Ulang Jadwal"
                : "Ya, Kirim ke Bracket"
        }
        onConfirm={() => {
          if (!pendingConfirm) return;
          if (pendingConfirm.kind === "delete-group") {
            executeDeleteGroup(pendingConfirm.groupId, pendingConfirm.groupName);
          } else if (pendingConfirm.kind === "random-groups") {
            executeRandomAssign(pendingConfirm.groupCount);
          } else if (pendingConfirm.kind === "generate-schedule") {
            executeGenerateSchedule(pendingConfirm.doubleRound);
          } else if (pendingConfirm.kind === "advance-knockout") {
            executeAdvanceKnockout();
          }
        }}
      />
    </div>
  );
}
