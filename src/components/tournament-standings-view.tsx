import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { GroupStandingRow } from "@/modules/bracket/group-stage";

export interface TournamentStandingsViewProps {
  title?: string;
  subtitle?: string;
  standings: GroupStandingRow[];
  highlightTopN?: number;
  compact?: boolean;
  emptyText?: string;
}

export function TournamentStandingsView({
  title,
  subtitle,
  standings,
  highlightTopN = 0,
  compact = false,
  emptyText = "Belum ada tim terdaftar pada grup ini.",
}: TournamentStandingsViewProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {title ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] ${
            compact ? "px-3 py-2" : "px-4 py-3"
          }`}
        >
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center justify-center rounded-lg bg-[#2B468B]/10 text-[#2B468B] ${
                compact ? "size-6" : "size-7"
              }`}
            >
              <Trophy className={compact ? "size-3.5" : "size-4"} />
            </div>
            <div>
              <h3
                className={`font-bold text-[#2B2F36] ${
                  compact ? "text-xs" : "text-sm"
                }`}
              >
                {title}
              </h3>
              {subtitle ? (
                <p className="text-[11px] text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </div>

          {highlightTopN > 0 ? (
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-700"
            >
              Top {highlightTopN} Lolos
            </Badge>
          ) : null}
        </div>
      ) : null}

      {standings.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className={`${compact ? "px-2.5 py-2" : "px-3 py-2.5"} w-12 text-center`}>
                  Rank
                </th>
                <th className={compact ? "px-2.5 py-2" : "px-3 py-2.5"}>Tim</th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Main"
                >
                  MP
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Menang"
                >
                  W
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Seri"
                >
                  D
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Kalah"
                >
                  L
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Gol / Skor Masuk"
                >
                  GF
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Gol / Skor Kemasukan"
                >
                  GA
                </th>
                <th
                  className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center`}
                  title="Selisih Skor"
                >
                  GD
                </th>
                <th
                  className={`${compact ? "px-2.5 py-2" : "px-3 py-2.5"} text-center font-bold text-[#2B468B]`}
                  title="Poin"
                >
                  PTS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {standings.map((row) => {
                const isQualified =
                  highlightTopN > 0 && row.rank <= highlightTopN;
                const gdFormatted = row.gd > 0 ? `+${row.gd}` : String(row.gd);

                return (
                  <tr
                    key={row.participantId}
                    className={
                      isQualified
                        ? "bg-emerald-50/55 transition-colors hover:bg-emerald-50"
                        : "transition-colors hover:bg-slate-50/80"
                    }
                  >
                    <td
                      className={`${compact ? "px-2.5 py-2" : "px-3 py-2.5"} text-center`}
                    >
                      <span
                        className={`inline-flex size-6 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${
                          isQualified
                            ? "bg-emerald-600 text-white"
                            : row.rank === 1
                              ? "bg-[#2B468B] text-white"
                              : "bg-slate-100 text-[#2B2F36]"
                        }`}
                      >
                        {row.rank}
                      </span>
                    </td>
                    <td className={compact ? "px-2.5 py-2" : "px-3 py-2.5"}>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#2B2F36]">
                          {row.name}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {row.code}
                        </p>
                      </div>
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-slate-700`}
                    >
                      {row.mp}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-emerald-700`}
                    >
                      {row.w}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-amber-700`}
                    >
                      {row.d}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-[#D6000D]`}
                    >
                      {row.l}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-slate-600`}
                    >
                      {row.gf}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums text-slate-600`}
                    >
                      {row.ga}
                    </td>
                    <td
                      className={`${compact ? "px-2 py-2" : "px-2.5 py-2.5"} text-center font-mono tabular-nums ${
                        row.gd > 0
                          ? "font-semibold text-emerald-700"
                          : row.gd < 0
                            ? "font-semibold text-[#D6000D]"
                            : "text-slate-600"
                      }`}
                    >
                      {gdFormatted}
                    </td>
                    <td
                      className={`${compact ? "px-2.5 py-2" : "px-3 py-2.5"} text-center font-mono text-sm font-extrabold tabular-nums text-[#2B468B]`}
                    >
                      {row.pts}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
