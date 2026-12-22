"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  FileSearch,
  GitCompare,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  ApiClientError,
  ApiDemoAnalyzeResponse,
  museumApi,
} from "@/lib/api";

interface EditableWitness {
  id: string;
  witness_name: string;
  role: string;
  statement: string;
}

const DEFAULT_EVENT_TITLE = "Conservatory Hall B — 22:14 Encore Blackout";

const DEFAULT_STATEMENTS: EditableWitness[] = [
  {
    id: "w1",
    witness_name: "Marcus Thorne",
    role: "Stagehand (Wing Left)",
    statement:
      "At 22:14 the overhead rig tripped and all hall lights went pitch dark for eleven seconds. Just before the relay clicked back on, Julian Vance eased the grand piano fallboard completely shut and walked left toward the exit door.",
  },
  {
    id: "w2",
    witness_name: "Clara Lindqvist",
    role: "Audience Member (Row B)",
    statement:
      "The blackout lasted barely four seconds and amber exit signs kept the piano silhouette clear. When the stage lights returned at 22:15, the piano lid and fallboard were wide open and nobody crossed left off the stage.",
  },
  {
    id: "w3",
    witness_name: "Jules Vermeer",
    role: "Audio Engineer (Rear Booth)",
    statement:
      "Channel 4 clipped right at 22:14:08 when the dimmer circuit overloaded, cutting stage mains for about ten seconds. A heavy wooden thud echoes at 22:14:15 in the booth mic log, though acoustic reflections obscure whether a lid closed or a monitor shifted.",
  },
];

const PRECOMPUTED_DEMO_RESULT: ApiDemoAnalyzeResponse = {
  mode: "precomputed_demo",
  provider: "precomputed",
  model: "reference-baseline-v1",
  claims: [
    {
      witness_name: "Marcus Thorne",
      statement_id: "w1",
      claim: "Power circuit tripped at 22:14 leaving stage dark for 11 seconds.",
      status: "agreement",
    },
    {
      witness_name: "Jules Vermeer",
      statement_id: "w3",
      claim: "Dimmer circuit overloaded at 22:14:08 cutting mains for ~10 seconds.",
      status: "agreement",
    },
    {
      witness_name: "Marcus Thorne",
      statement_id: "w1",
      claim: "Julian Vance eased the grand piano fallboard shut and exited left.",
      status: "contradiction",
    },
    {
      witness_name: "Clara Lindqvist",
      statement_id: "w2",
      claim: "Fallboard remained wide open and nobody crossed stage left.",
      status: "contradiction",
    },
    {
      witness_name: "Jules Vermeer",
      statement_id: "w3",
      claim: "Booth mic recorded an unidentified wooden thud at 22:14:15.",
      status: "uncertain",
    },
  ],
  agreements: [
    "Dimmer overload interrupted main stage lighting around 22:14.",
    "Emergency or residual reflection left ambiguous low-light visibility conditions across different seating angles.",
    "A physical sound event occurred roughly 7 seconds into the outage.",
  ],
  contradictions: [
    {
      topic: "Piano Fallboard State",
      witness_a: "Marcus Thorne",
      witness_b: "Clara Lindqvist",
      explanation:
        "Thorne asserts the fallboard was completely shut before lights returned; Lindqvist reports both the lid and fallboard remained wide open from Row B.",
      severity: "high",
    },
    {
      topic: "Blackout Duration & Visibility",
      witness_a: "Marcus Thorne",
      witness_b: "Clara Lindqvist",
      explanation:
        "Thorne recalls 11 seconds of pitch darkness (corroborated by Vermeer's ~10s mains log), whereas Lindqvist perceived only ~4 seconds lit by amber exit signage.",
      severity: "medium",
    },
    {
      topic: "Performer Exit Movement",
      witness_a: "Marcus Thorne",
      witness_b: "Clara Lindqvist",
      explanation:
        "Thorne describes Vance walking stage left; Lindqvist observed nobody crossing off stage toward wing left.",
      severity: "high",
    },
  ],
  supporting_evidence: [
    "Channel 4 dimmer circuit log timestamped 22:14:08 corroborates power loss.",
    "Booth microphone acoustic spike at 22:14:15 requires physical verification against lid vs. stage monitor.",
    "Stage Floor Photograph (22:16 CET) needed to verify post-blackout fallboard position.",
  ],
  reconstructed_timeline: [
    {
      time_label: "22:14:08",
      event: "Overhead dimmer circuit trips, interrupting primary hall lighting.",
      status: "agreed",
      sources: ["Marcus Thorne", "Jules Vermeer"],
    },
    {
      time_label: "22:14:12 – 22:14:18",
      event: "Outage duration perceived differently (4s amber silhouette vs. 10–11s blackout).",
      status: "disputed",
      sources: ["Clara Lindqvist", "Marcus Thorne"],
    },
    {
      time_label: "22:14:15",
      event: "Unresolved wooden acoustic transient captured on rear booth channel.",
      status: "unknown",
      sources: ["Jules Vermeer"],
    },
    {
      time_label: "22:15:00",
      event: "Lights return; witnesses report opposite fallboard positions.",
      status: "disputed",
      sources: ["Marcus Thorne", "Clara Lindqvist"],
    },
  ],
  alternative_explanations: [
    {
      title: "Differential Sightline Occlusion",
      rationale:
        "Wing Left view may have seen the performer stoop behind an angled acoustic baffle while Row B's view remained blocked by floor glare.",
      uncertainty: "Without overhead photography during blackout, physical motion remains unverified.",
    },
    {
      title: "Fallboard Motion Reversal / Double Action",
      rationale:
        "The 22:14:15 thud could reflect a closing attempt immediately prop-reset before full illumination at 22:15.",
      uncertainty: "No second witness confirms a lid adjustment between 22:14:15 and 22:15.",
    },
  ],
};

type DemoTab = "overview" | "contradictions" | "timeline" | "explanations";

export function InteractiveDemo() {
  const [statements, setStatements] =
    useState<EditableWitness[]>(DEFAULT_STATEMENTS);
  const [result, setResult] = useState<ApiDemoAnalyzeResponse>(
    PRECOMPUTED_DEMO_RESULT
  );
  const [activeTab, setActiveTab] = useState<DemoTab>("overview");
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    museumApi.warmUpBackend();
  }, []);

  const isDefaultUnmodified = useMemo(() => {
    return statements.every(
      (s, idx) =>
        s.statement.trim() === DEFAULT_STATEMENTS[idx].statement.trim() &&
        s.witness_name.trim() === DEFAULT_STATEMENTS[idx].witness_name.trim()
    );
  }, [statements]);

  const handleRunAnalysis = async () => {
    setAnalyzing(true);
    setErrorMessage(null);
    setStatusMessage(
      "Sending witness statements to Gemini for claim & contradiction analysis..."
    );
    const wakeNoticeTimer = setTimeout(() => {
      setStatusMessage(
        "Waking museum AI service & running Gemini analysis (first Render request can take ~30–45s)..."
      );
    }, 4500);

    try {
      const live = await museumApi.demoAnalyzeStatements({
        event_title: DEFAULT_EVENT_TITLE,
        statements,
      });
      setResult(live);
      setStatusMessage(
        `Live AI analysis completed via ${live.provider.toUpperCase()} (${live.model}).`
      );
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Live AI backend is currently unavailable.";

      if (isDefaultUnmodified) {
        setResult(PRECOMPUTED_DEMO_RESULT);
        setStatusMessage(
          `Live AI unavailable (${msg}). Displaying clearly labeled precomputed baseline output for the default statements.`
        );
      } else {
        setErrorMessage(
          `${msg} Edit or retry shortly, or reset to view the precomputed sample analysis.`
        );
        setStatusMessage(null);
      }
    } finally {
      clearTimeout(wakeNoticeTimer);
      setAnalyzing(false);
    }
  };

  const handleReset = () => {
    setStatements(DEFAULT_STATEMENTS);
    setResult(PRECOMPUTED_DEMO_RESULT);
    setErrorMessage(null);
    setStatusMessage(
      "Restored default statements with precomputed reference output. Click Run AI Analysis to test live Gemini."
    );
  };

  return (
    <section
      id="interactive-demo"
      className="relative border-b border-[#F1F5F9]/10 bg-[#070B14] py-20 sm:py-28 scroll-mt-16"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#F1F5F9]/10 pb-6 lg:flex-row lg:items-end">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
              <Cpu className="h-3.5 w-3.5" />
              Interactive Investigation Sandbox · No Account Required
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
              Test AI Contradiction Detection Live
            </h2>
            <p className="text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Edit any of the three witness statements below—change a time,
              color, action, or location—and trigger Gemini analysis to see
              extracted claims, agreements, contradictions, timelines, and
              alternative explanations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#101827] px-3.5 py-2.5 font-mono text-xs uppercase tracking-[0.1em] text-[#94A3B8] transition-colors hover:border-[#22D3EE]/60 hover:text-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sample
            </button>
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className="cursor-pointer inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] transition-colors hover:bg-[#38E1FA] disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analyzing Accounts...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Run AI Analysis
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status / Provenance Notice Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border px-4 py-3 font-mono text-xs ${
            errorMessage
              ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]"
              : result.mode === "live_ai"
              ? "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]"
              : "border-[#F1F5F9]/14 bg-[#101827] text-[#94A3B8]"
          }`}
        >
          <div className="flex items-center gap-2">
            {result.mode === "live_ai" ? (
              <span className="inline-block h-2 w-2 bg-[#34D399]" />
            ) : (
              <span className="inline-block h-2 w-2 bg-[#22D3EE]" />
            )}
            <span>
              {errorMessage
                ? errorMessage
                : statusMessage ||
                  (result.mode === "live_ai"
                    ? `LIVE AI RESULT · ${result.provider.toUpperCase()} (${result.model})`
                    : "PRECOMPUTED SAMPLE OUTPUT · Default unmodified statements shown below. Click 'Run AI Analysis' for live Gemini analysis.")}
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
            {result.mode === "live_ai" ? "Real Gemini Output" : "Precomputed Baseline"}
          </span>
        </div>

        {/* Split Workspace: 3 Editable Statements (Left) <-> Investigation Output (Right) */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Editable Witness Inputs */}
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
              <span>Editable Witness Accounts ({statements.length})</span>
              <span className="text-[#22D3EE]">{DEFAULT_EVENT_TITLE}</span>
            </div>

            {statements.map((w, idx) => (
              <div
                key={w.id}
                className="border border-[#F1F5F9]/12 bg-[#101827] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#F1F5F9]">
                    0{idx + 1} · {w.witness_name}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    {w.role}
                  </span>
                </div>
                <label htmlFor={`demo-stmt-${w.id}`} className="sr-only">
                  Statement by {w.witness_name}
                </label>
                <textarea
                  id={`demo-stmt-${w.id}`}
                  rows={4}
                  value={w.statement}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStatements((prev) =>
                      prev.map((item) =>
                        item.id === w.id ? { ...item, statement: val } : item
                      )
                    );
                  }}
                  className="w-full border border-[#F1F5F9]/12 bg-[#070B14] p-3 text-xs leading-relaxed text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Right: Structured Analytical Outputs */}
          <div className="flex flex-col border border-[#F1F5F9]/12 bg-[#101827] lg:col-span-7">
            {/* Output Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 px-4 py-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    id: "overview",
                    label: `Claims & Agreements (${result.claims.length})`,
                    icon: FileSearch,
                  },
                  {
                    id: "contradictions",
                    label: `Contradictions (${result.contradictions.length})`,
                    icon: GitCompare,
                  },
                  {
                    id: "timeline",
                    label: `Timeline (${result.reconstructed_timeline.length})`,
                    icon: Clock,
                  },
                  {
                    id: "explanations",
                    label: `Hypotheses (${result.alternative_explanations.length})`,
                    icon: HelpCircle,
                  },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id as DemoTab)}
                      className={`cursor-pointer inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors ${
                        active
                          ? "border-[#22D3EE] bg-[#22D3EE]/12 text-[#22D3EE]"
                          : "border-transparent text-[#94A3B8] hover:text-[#F1F5F9]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 p-6">
              <motion.div
                key={`${activeTab}-${result.mode}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14 }}
                className="space-y-6"
              >
                  {activeTab === "overview" && (
                    <>
                      <div className="space-y-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                          Extracted Claims
                        </div>
                        <div className="space-y-2">
                          {result.claims.map((c, idx) => (
                            <div
                              key={idx}
                              className="flex flex-wrap items-start justify-between gap-3 border border-[#F1F5F9]/10 bg-[#070B14] p-3.5"
                            >
                              <div className="space-y-1 flex-1 min-w-[200px]">
                                <div className="font-mono text-[10px] uppercase text-[#22D3EE]">
                                  {c.witness_name}
                                </div>
                                <p className="text-xs leading-relaxed text-[#F1F5F9]">
                                  {c.claim}
                                </p>
                              </div>
                              <span
                                className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                  c.status === "agreement"
                                    ? "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"
                                    : c.status === "contradiction"
                                    ? "border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]"
                                    : "border-[#94A3B8]/35 bg-[#94A3B8]/10 text-[#94A3B8]"
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="border border-[#34D399]/25 bg-[#070B14] p-4 space-y-2">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#34D399]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified Agreements
                          </div>
                          <ul className="space-y-1.5 text-xs leading-relaxed text-[#94A3B8]">
                            {result.agreements.map((a, i) => (
                              <li key={i}>• {a}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="border border-[#22D3EE]/25 bg-[#070B14] p-4 space-y-2">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
                            Supporting &amp; Needed Evidence
                          </div>
                          <ul className="space-y-1.5 text-xs leading-relaxed text-[#94A3B8]">
                            {result.supporting_evidence.map((e, i) => (
                              <li key={i}>• {e}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </>
                  )}

                  {activeTab === "contradictions" && (
                    <div className="space-y-3">
                      {result.contradictions.length === 0 ? (
                        <p className="text-xs text-[#94A3B8]">
                          No direct contradictions detected among these statements.
                        </p>
                      ) : (
                        result.contradictions.map((ctr, idx) => (
                          <div
                            key={idx}
                            className="border border-[#FB7185]/35 bg-[#070B14] p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#FB7185]">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {ctr.topic}
                              </span>
                              <span className="border border-[#FB7185]/40 px-2 py-0.5 font-mono text-[10px] uppercase text-[#FB7185]">
                                {ctr.severity} conflict
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#F1F5F9]">
                              {ctr.witness_a} ↔ {ctr.witness_b}
                            </div>
                            <p className="text-xs leading-relaxed text-[#94A3B8]">
                              {ctr.explanation}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTab === "timeline" && (
                    <div className="space-y-4 border-l border-[#22D3EE]/35 pl-5">
                      {result.reconstructed_timeline.map((item, idx) => (
                        <div
                          key={idx}
                          className="relative border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-1.5"
                        >
                          <span
                            className={`absolute -left-[25px] top-5 h-2.5 w-2.5 ${
                              item.status === "agreed"
                                ? "bg-[#34D399]"
                                : item.status === "disputed"
                                ? "bg-[#FB7185]"
                                : "bg-[#94A3B8]"
                            }`}
                          />
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-[#22D3EE]">{item.time_label}</span>
                            <span
                              className={`uppercase ${
                                item.status === "agreed"
                                  ? "text-[#34D399]"
                                  : item.status === "disputed"
                                  ? "text-[#FB7185]"
                                  : "text-[#94A3B8]"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-[#F1F5F9]">
                            {item.event}
                          </p>
                          {item.sources.length > 0 && (
                            <div className="font-mono text-[10px] text-[#94A3B8]">
                              Sources: {item.sources.join(" · ")}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTab === "explanations" && (
                    <div className="space-y-3">
                      {result.alternative_explanations.map((alt, idx) => (
                        <div
                          key={idx}
                          className="border border-[#F1F5F9]/12 bg-[#070B14] p-4 space-y-2"
                        >
                          <div className="font-mono text-xs font-medium text-[#22D3EE]">
                            Hypothesis 0{idx + 1} · {alt.title}
                          </div>
                          <p className="text-xs leading-relaxed text-[#F1F5F9]/90">
                            {alt.rationale}
                          </p>
                          <p className="border-t border-[#F1F5F9]/8 pt-2 font-mono text-[11px] text-[#94A3B8]">
                            Remaining Uncertainty: {alt.uncertainty}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9]/10 bg-[#070B14]/70 px-6 py-4">
              <span className="font-mono text-[11px] text-[#94A3B8]">
                Ready to investigate real evidence with photographs, PDFs, and audio?
              </span>
              <Link
                href="/create"
                className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-[#22D3EE] hover:underline"
              >
                Open Investigation Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
