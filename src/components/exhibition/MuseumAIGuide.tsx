"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import {
  ApiAIAskResponse,
  ApiClaim,
  ApiClientError,
  ApiTestimony,
  museumApi,
} from "@/lib/api";

interface ChatTurn {
  question: string;
  response: ApiAIAskResponse;
}

export function MuseumAIGuide({
  exhibitionId,
  exhibitionTitle,
  testimonies,
  claims,
  hasAudio,
  onJumpToCitation,
}: {
  exhibitionId: string;
  exhibitionTitle: string;
  testimonies: ApiTestimony[];
  claims: ApiClaim[];
  hasAudio: boolean;
  onJumpToCitation: (sourceId: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const suggestedQuestions = useMemo(() => {
    const prompts: string[] = [];
    if (testimonies.length >= 2) {
      prompts.push(
        `Where do ${testimonies[0].witness_name} and ${testimonies[1].witness_name} disagree?`
      );
    } else {
      prompts.push(`What core details remain disputed in ${exhibitionTitle}?`);
    }
    const disputed = claims.find((c) => c.status === "disputed");
    if (disputed && disputed.topic) {
      prompts.push(`What evidence exists regarding "${disputed.topic}"?`);
    } else {
      prompts.push("What supporting evidence has been verified so far?");
    }
    if (hasAudio) {
      prompts.push("What key details appear in the spoken audio transcripts?");
    } else {
      prompts.push("What gaps or unanswered questions remain in these accounts?");
    }
    return prompts;
  }, [exhibitionTitle, testimonies, claims, hasAudio]);

  const submitQuestion = async (qText: string) => {
    const clean = qText.trim();
    if (!clean) return;
    setAsking(true);
    setError(null);
    try {
      const res = await museumApi.askExhibition(exhibitionId, clean, 6);
      setTurns((prev) => [{ question: clean, response: res }, ...prev]);
      setQuestion("");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "AI Guide query failed."
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="border border-[#22D3EE]/35 bg-[#101827] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9]/10 pb-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
            <MessageSquare className="h-3.5 w-3.5" />
            Museum AI Guide · Grounded Exhibition Assistant
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Answers rely strictly on authorized testimonies, evidence observations, and transcripts in this exhibition.
          </p>
        </div>
      </div>

      {/* Context-Aware Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {suggestedQuestions.map((sq) => (
          <button
            key={sq}
            type="button"
            disabled={asking}
            onClick={() => submitQuestion(sq)}
            className="cursor-pointer inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#070B14] px-3 py-1.5 font-mono text-[11px] text-[#94A3B8] transition-colors hover:border-[#22D3EE] hover:text-[#F1F5F9] disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-[#22D3EE]" />
            {sq}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about disagreements, timestamps, or evidence citations..."
          className="flex-1 border border-[#F1F5F9]/15 bg-[#070B14] px-3.5 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-[#22D3EE]"
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="cursor-pointer inline-flex items-center gap-1.5 border border-[#22D3EE]/45 bg-[#22D3EE] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.1em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {asking ? "Retrieving..." : "Ask Guide"}
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-2 border border-[#FB7185]/40 bg-[#FB7185]/10 px-3 py-2 font-mono text-xs text-[#FB7185]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Answers & Clickable Citations */}
      {turns.length > 0 && (
        <div className="space-y-4">
          {turns.map((turn, tIdx) => (
            <div
              key={tIdx}
              className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-3"
            >
              <div className="font-mono text-[11px] text-[#22D3EE]">
                Q: {turn.question}
              </div>

              {!turn.response.sufficient_evidence && (
                <div className="border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#FBBF24]">
                  Insufficient Evidence Notice — Sources do not establish a complete answer.
                </div>
              )}

              <p className="text-sm leading-relaxed text-[#F1F5F9]/90">
                {turn.response.answer}
              </p>

              {turn.response.uncertainty_note && (
                <p className="font-mono text-[11px] text-[#22D3EE]">
                  Uncertainty: {turn.response.uncertainty_note}
                </p>
              )}

              {turn.response.citations.length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-[#F1F5F9]/10 pt-3">
                  {turn.response.citations.map((c, cIdx) => (
                    <button
                      key={`${c.source_id}-${cIdx}`}
                      type="button"
                      onClick={() => onJumpToCitation(c.source_id)}
                      className="cursor-pointer inline-flex items-center gap-1.5 border border-[#22D3EE]/35 bg-[#101827] px-2.5 py-1 font-mono text-[10px] text-[#22D3EE] hover:border-[#22D3EE]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {c.title} ({Math.round(c.similarity * 100)}%)
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
