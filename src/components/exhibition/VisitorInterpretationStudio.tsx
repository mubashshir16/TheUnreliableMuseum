"use client";

import { useMemo, useState } from "react";
import {
  CheckSquare,
  FileText,
  Scale,
  Sparkles,
  Square,
  Vote,
} from "lucide-react";
import {
  ApiClaim,
  ApiClientError,
  ApiEvidence,
  ApiInterpretationsSummary,
  ApiTestimony,
  museumApi,
} from "@/lib/api";

export function VisitorInterpretationStudio({
  exhibitionId,
  claims,
  evidence,
  testimonies,
  interpretations,
  onInterpretationsUpdated,
}: {
  exhibitionId: string;
  claims: ApiClaim[];
  evidence: ApiEvidence[];
  testimonies: ApiTestimony[];
  interpretations: ApiInterpretationsSummary | null;
  onInterpretationsUpdated: (next: ApiInterpretationsSummary) => void;
}) {
  const [label, setLabel] = useState("");
  const [rationale, setRationale] = useState("");
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const claimById = useMemo(
    () => new Map(claims.map((c) => [c.id, c])),
    [claims]
  );
  const evidenceById = useMemo(
    () => new Map(evidence.map((e) => [e.id, e])),
    [evidence]
  );

  const suggestedLabels = useMemo(() => {
    const out: string[] = [];
    testimonies.slice(0, 3).forEach((t) => {
      out.push(`Aligned with ${t.witness_name}`);
    });
    out.push("Account remains irreconcilable");
    return out;
  }, [testimonies]);

  const toggleClaim = (cid: string) => {
    setSelectedClaimIds((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
    );
  };

  const toggleEvidence = (eid: string) => {
    setSelectedEvidenceIds((prev) =>
      prev.includes(eid) ? prev.filter((x) => x !== eid) : [...prev, eid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setSubmitting(true);
    setNotice(null);
    try {
      await museumApi.submitInterpretation(exhibitionId, {
        interpretation_label: label.trim(),
        rationale: rationale.trim() || undefined,
        selected_claim_ids: selectedClaimIds,
        selected_evidence_ids: selectedEvidenceIds,
      });
      const updated = await museumApi.listInterpretations(exhibitionId);
      onInterpretationsUpdated(updated);
      setLabel("");
      setRationale("");
      setSelectedClaimIds([]);
      setSelectedEvidenceIds([]);
      setNotice(
        "Your personal reading has been archived with your selected citations."
      );
    } catch (err) {
      setNotice(
        err instanceof ApiClientError
          ? err.message
          : "Unable to record visitor reading."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9]/10 pb-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
            <Vote className="h-3.5 w-3.5" />
            Visitor Interpretation Studio ({interpretations?.total_responses ?? 0}{" "}
            readings)
          </div>
          <h3 className="mt-1.5 text-xl font-medium text-[#F1F5F9]">
            Assemble Your Case Reading
          </h3>
        </div>

        <div className="flex items-center gap-2 border border-[#22D3EE]/25 bg-[#070B14] px-3 py-1.5 font-mono text-[10px] text-[#94A3B8]">
          <Scale className="h-3.5 w-3.5 text-[#22D3EE]" />
          Visitor opinions are community perspectives and never establish factual truth.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Builder Form */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
          {suggestedLabels.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Quick Reading Frame
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedLabels.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLabel(preset)}
                    className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] ${
                      label === preset
                        ? "border-[#22D3EE] bg-[#22D3EE]/25 text-[#F1F5F9]"
                        : "border-[#F1F5F9]/12 bg-[#070B14] text-[#94A3B8] hover:text-[#F1F5F9]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="visitor-interp-label"
              className="block font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]"
            >
              Interpretation Headline *
            </label>
            <input
              id="visitor-interp-label"
              type="text"
              required
              minLength={2}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Power failure preceded the second entrance"
              className="mt-1.5 w-full border border-[#F1F5F9]/15 bg-[#070B14] px-3.5 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-[#22D3EE]"
            />
          </div>

          {/* Interactive Claim Picker */}
          {claims.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Step 1 · Select Witness Claims Supporting Your Reading (
                {selectedClaimIds.length})
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto border border-[#F1F5F9]/10 bg-[#070B14] p-2.5">
                {claims.map((c) => {
                  const checked = selectedClaimIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleClaim(c.id)}
                      className={`cursor-pointer flex w-full items-start gap-2 border p-2 text-left text-xs ${
                        checked
                          ? "border-[#22D3EE]/60 bg-[#162033] text-[#F1F5F9]"
                          : "border-transparent text-[#94A3B8] hover:text-[#F1F5F9]"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                      ) : (
                        <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                      )}
                      <span>{c.claim_text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive Evidence Picker */}
          {evidence.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Step 2 · Attach Evidence Cards ({selectedEvidenceIds.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {evidence.map((ev) => {
                  const checked = selectedEvidenceIds.includes(ev.id);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => toggleEvidence(ev.id)}
                      className={`cursor-pointer inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] ${
                        checked
                          ? "border-[#22D3EE] bg-[#22D3EE]/25 text-[#F1F5F9]"
                          : "border-[#F1F5F9]/15 bg-[#070B14] text-[#94A3B8] hover:text-[#F1F5F9]"
                      }`}
                    >
                      <FileText className="h-3 w-3" />
                      {ev.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="visitor-interp-rationale"
              className="block font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]"
            >
              Step 3 · Reasoning &amp; Synthesis
            </label>
            <textarea
              id="visitor-interp-rationale"
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Explain why these claims and artifacts lead you to this interpretation..."
              className="mt-1.5 w-full border border-[#F1F5F9]/15 bg-[#070B14] px-3.5 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-[#22D3EE]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !label.trim()}
            className="cursor-pointer border border-[#22D3EE]/40 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] hover:bg-[#38E1FA] disabled:opacity-50"
          >
            {submitting ? "Archiving Reading..." : "Submit Visitor Reading"}
          </button>

          {notice && (
            <p className="font-mono text-xs text-[#22D3EE]">{notice}</p>
          )}
        </form>

        {/* Community Breakdown & Recent Readings */}
        <div className="space-y-4 lg:col-span-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
            Aggregated Community Readings
          </div>

          {interpretations && interpretations.buckets.length > 0 ? (
            <div className="space-y-3 border border-[#F1F5F9]/10 bg-[#070B14] p-4">
              {interpretations.buckets.map((b) => (
                <div key={b.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] text-[#F1F5F9]">
                    <span className="truncate pr-2">{b.label}</span>
                    <span className="shrink-0 text-[#22D3EE]">
                      {b.share_percent}% ({b.count})
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#162033]">
                    <div
                      className="h-full bg-[#22D3EE]"
                      style={{ width: `${b.share_percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 font-mono text-xs text-[#94A3B8]">
              Be the first visitor to contribute an interpretive reading.
            </div>
          )}

          {interpretations && interpretations.recent.length > 0 && (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Recent Public Interpretations
              </div>
              {interpretations.recent.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="border border-[#F1F5F9]/10 bg-[#070B14] p-3 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#F1F5F9]">
                    <Sparkles className="h-3 w-3 text-[#22D3EE]" />
                    {item.interpretation_label}
                  </div>
                  {item.rationale && (
                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      {item.rationale}
                    </p>
                  )}
                  {(item.selected_claim_ids?.length ||
                    item.selected_evidence_ids?.length) ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.selected_claim_ids?.map((cid) => (
                        <span
                          key={cid}
                          className="border border-[#22D3EE]/35 bg-[#162033] px-1.5 py-0.5 font-mono text-[9px] text-[#22D3EE]"
                        >
                          Claim: {claimById.get(cid)?.topic || cid.slice(0, 8)}
                        </span>
                      ))}
                      {item.selected_evidence_ids?.map((eid) => (
                        <span
                          key={eid}
                          className="border border-[#F1F5F9]/15 bg-[#101827] px-1.5 py-0.5 font-mono text-[9px] text-[#94A3B8]"
                        >
                          Evidence: {evidenceById.get(eid)?.title || eid.slice(0, 8)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
