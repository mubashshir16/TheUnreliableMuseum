"use client";

import { useEffect, useMemo, useState } from "react";
import { GitCommit, History, PlusCircle, MinusCircle, AlertTriangle } from "lucide-react";
import {
  ApiMemoryEvolutionReport,
  ApiTestimony,
  ApiTestimonyVersion,
  museumApi,
} from "@/lib/api";

interface DiffToken {
  text: string;
  kind: "same" | "added" | "removed";
}

function computeWordDiff(oldText: string, newText: string): {
  leftTokens: DiffToken[];
  rightTokens: DiffToken[];
} {
  const a = oldText.trim().split(/\s+/).filter(Boolean);
  const b = newText.trim().split(/\s+/).filter(Boolean);
  const m = a.length;
  const n = b.length;

  // Guard huge inputs from O(mn) blowup
  if (m * n > 250000) {
    return {
      leftTokens: [{ text: oldText, kind: "removed" }],
      rightTokens: [{ text: newText, kind: "added" }],
    };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const leftTokens: DiffToken[] = [];
  const rightTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      leftTokens.push({ text: a[i], kind: "same" });
      rightTokens.push({ text: b[j], kind: "same" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      leftTokens.push({ text: a[i], kind: "removed" });
      i++;
    } else {
      rightTokens.push({ text: b[j], kind: "added" });
      j++;
    }
  }
  while (i < m) {
    leftTokens.push({ text: a[i++], kind: "removed" });
  }
  while (j < n) {
    rightTokens.push({ text: b[j++], kind: "added" });
  }

  return { leftTokens, rightTokens };
}

export function MemoryEvolutionViewer({
  reports,
  testimonies,
}: {
  reports: ApiMemoryEvolutionReport[];
  testimonies: ApiTestimony[];
}) {
  const uniqueReports = useMemo(() => {
    const byKey = new Map<string, ApiMemoryEvolutionReport>();
    for (const r of reports) {
      const k = `${r.testimony_id}:${r.from_version}:${r.to_version}`;
      byKey.set(k, r);
    }
    return Array.from(byKey.values());
  }, [reports]);

  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [versionsByTestimony, setVersionsByTestimony] = useState<
    Record<string, ApiTestimonyVersion[]>
  >({});
  const [versionPair, setVersionPair] = useState<{ from: number; to: number } | null>(
    null
  );
  const [loadingTestimonyId, setLoadingTestimonyId] = useState<string | null>(null);

  const testimonyById = useMemo(
    () => new Map(testimonies.map((t) => [t.id, t])),
    [testimonies]
  );

  const activeReport =
    uniqueReports.find((r) => r.id === selectedReportId) || uniqueReports[0];
  const activeTestimonyId = activeReport?.testimony_id || testimonies[0]?.id || "";
  const activeTestimony = testimonyById.get(activeTestimonyId);
  const alreadyFetched = Object.prototype.hasOwnProperty.call(
    versionsByTestimony,
    activeTestimonyId
  );
  const loadingVersions =
    Boolean(activeTestimonyId) &&
    !alreadyFetched &&
    loadingTestimonyId === activeTestimonyId;

  useEffect(() => {
    if (!activeTestimonyId || alreadyFetched) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingTestimonyId(activeTestimonyId);
    });
    museumApi
      .getTestimonyVersions(activeTestimonyId)
      .then((vers) => {
        if (!active) return;
        const sorted = [...vers].sort(
          (a, b) => a.version_number - b.version_number
        );
        setVersionsByTestimony((prev) => ({ ...prev, [activeTestimonyId]: sorted }));
      })
      .catch(() => {
        if (!active) return;
        setVersionsByTestimony((prev) => ({ ...prev, [activeTestimonyId]: [] }));
      })
      .finally(() => {
        if (active) setLoadingTestimonyId((cur) => (cur === activeTestimonyId ? null : cur));
      });
    return () => {
      active = false;
    };
  }, [activeTestimonyId, alreadyFetched]);

  const versions = versionsByTestimony[activeTestimonyId] || [];
  const defaultFrom = activeReport?.from_version ?? versions[0]?.version_number ?? 1;
  const defaultTo =
    activeReport?.to_version ??
    versions[versions.length - 1]?.version_number ??
    1;
  const effectiveFrom = versionPair?.from ?? defaultFrom;
  const effectiveTo = versionPair?.to ?? defaultTo;

  const verA = versions.find((v) => v.version_number === effectiveFrom) || versions[0];
  const verB =
    versions.find((v) => v.version_number === effectiveTo) ||
    versions[versions.length - 1];

  const diff = useMemo(() => {
    if (!verA || !verB) return null;
    return computeWordDiff(verA.content, verB.content);
  }, [verA, verB]);

  if (uniqueReports.length === 0) {
    return (
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-8 text-sm text-[#94A3B8]">
        No approved testimony revision reports exist for this exhibition yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Evolution Selector Tabs */}
      {uniqueReports.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {uniqueReports.map((rep) => {
            const w = testimonyById.get(rep.testimony_id);
            const active = rep.id === activeReport?.id;
            return (
              <button
                key={rep.id}
                type="button"
                onClick={() => {
                  setSelectedReportId(rep.id);
                  setVersionPair(null);
                }}
                className={`cursor-pointer inline-flex items-center gap-2 border px-3 py-2 font-mono text-xs ${
                  active
                    ? "border-[#22D3EE] bg-[#162033] text-[#F1F5F9]"
                    : "border-[#F1F5F9]/12 bg-[#101827] text-[#94A3B8]"
                }`}
              >
                <History className="h-3.5 w-3.5 text-[#22D3EE]" />
                {w?.witness_name || "Witness"} (v{rep.from_version} → v{rep.to_version})
              </button>
            );
          })}
        </div>
      )}

      {activeReport && (
        <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9]/10 pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                Memory Evolution · {activeTestimony?.witness_name || "Witness"}
              </div>
              <h3 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                Version {activeReport.from_version} → Version {activeReport.to_version} Shift Analysis
              </h3>
            </div>

            {versions.length >= 2 && (
              <div className="flex items-center gap-2 font-mono text-xs">
                <select
                  aria-label="Compare base version"
                  value={verA?.version_number || effectiveFrom}
                  onChange={(e) =>
                    setVersionPair({
                      from: Number(e.target.value),
                      to: verB?.version_number || effectiveTo,
                    })
                  }
                  className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 text-[#F1F5F9]"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.version_number}>
                      v{v.version_number}
                    </option>
                  ))}
                </select>
                <span className="text-[#94A3B8]">→</span>
                <select
                  aria-label="Compare target version"
                  value={verB?.version_number || effectiveTo}
                  onChange={(e) =>
                    setVersionPair({
                      from: verA?.version_number || effectiveFrom,
                      to: Number(e.target.value),
                    })
                  }
                  className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 text-[#F1F5F9]"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.version_number}>
                      v{v.version_number}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {activeReport.summary && (
            <p className="text-sm leading-relaxed text-[#F1F5F9]/88">
              {activeReport.summary}
            </p>
          )}

          {/* Side-by-Side Live Version Diff */}
          {loadingVersions ? (
            <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-5 font-mono text-xs text-[#94A3B8]">
              Loading verbatim testimony version snapshots...
            </div>
          ) : diff && verA && verB ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                <span>Side-by-Side Textual Diff</span>
                <span>
                  Red = Removed/Altered · Green = Newly Introduced
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="border border-[#F1F5F9]/12 bg-[#070B14] p-4 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-2 font-mono text-[11px] text-[#94A3B8]">
                    <span className="inline-flex items-center gap-1.5">
                      <GitCommit className="h-3.5 w-3.5 text-[#FB7185]" />
                      Version {verA.version_number}
                    </span>
                    <span>{new Date(verA.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#F1F5F9]/85">
                    {diff.leftTokens.map((tok, i) => (
                      <span
                        key={i}
                        className={
                          tok.kind === "removed"
                            ? "bg-[#FB7185]/20 text-[#FB7185] line-through px-0.5"
                            : ""
                        }
                      >
                        {tok.text}{" "}
                      </span>
                    ))}
                  </p>
                </div>

                <div className="border border-[#22D3EE]/30 bg-[#070B14] p-4 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-2 font-mono text-[11px] text-[#22D3EE]">
                    <span className="inline-flex items-center gap-1.5">
                      <GitCommit className="h-3.5 w-3.5 text-[#34D399]" />
                      Version {verB.version_number}
                    </span>
                    <span>{new Date(verB.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#F1F5F9]/92">
                    {diff.rightTokens.map((tok, i) => (
                      <span
                        key={i}
                        className={
                          tok.kind === "added"
                            ? "bg-[#34D399]/20 text-[#34D399] px-0.5"
                            : ""
                        }
                      >
                        {tok.text}{" "}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* AI Change Breakdown */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="border border-[#34D399]/25 bg-[#070B14] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#34D399]">
                <PlusCircle className="h-3.5 w-3.5" /> Added Details
              </div>
              {activeReport.added_details.length > 0 ? (
                <ul className="space-y-1 text-[#94A3B8]">
                  {activeReport.added_details.map((d, i) => (
                    <li key={i}>+ {d}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-[#94A3B8]/60">None detected.</span>
              )}
            </div>

            <div className="border border-[#FB7185]/25 bg-[#070B14] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#FB7185]">
                <MinusCircle className="h-3.5 w-3.5" /> Removed Details
              </div>
              {activeReport.removed_details.length > 0 ? (
                <ul className="space-y-1 text-[#94A3B8]">
                  {activeReport.removed_details.map((d, i) => (
                    <li key={i}>- {d}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-[#94A3B8]/60">None detected.</span>
              )}
            </div>

            <div className="border border-[#FBBF24]/25 bg-[#070B14] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#FBBF24]">
                <AlertTriangle className="h-3.5 w-3.5" /> Modified / Emerging Shifts
              </div>
              {[
                ...activeReport.modified_statements,
                ...activeReport.changed_timestamps,
                ...activeReport.emerging_contradictions,
              ].length > 0 ? (
                <ul className="space-y-1 text-[#94A3B8]">
                  {activeReport.modified_statements.map((m, i) => (
                    <li key={`m-${i}`}>• {m}</li>
                  ))}
                  {activeReport.changed_timestamps.map((c, i) => (
                    <li key={`c-${i}`}>⏱ {c}</li>
                  ))}
                  {activeReport.emerging_contradictions.map((e, i) => (
                    <li key={`e-${i}`} className="text-[#FB7185]">
                      ! {e}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-[#94A3B8]/60">
                  Consistent phrasing retained.
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
