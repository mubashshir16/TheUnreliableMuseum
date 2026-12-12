"use client";

import { useMemo, useRef, useState } from "react";
import {
  FileAudio,
  Pause,
  Play,
  Search,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  ApiAudioTranscript,
  ApiClaim,
  ApiClaimSource,
  ApiEvidence,
} from "@/lib/api";

function deterministicWaveform(seedStr: string, bars = 48): number[] {
  const out: number[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = 0; i < bars; i++) {
    const val = Math.abs(Math.sin(hash * 0.0001 + i * 0.55));
    out.push(0.22 + val * 0.78);
  }
  return out;
}

export function MemoryEchoesPlayer({
  audioEvidence,
  transcripts,
  claims,
  claimSources,
  audioUrls,
  onLoadAudioUrl,
  onInspectClaimSource,
}: {
  audioEvidence: ApiEvidence[];
  transcripts: ApiAudioTranscript[];
  claims: ApiClaim[];
  claimSources: ApiClaimSource[];
  audioUrls: Record<string, string>;
  onLoadAudioUrl: (ev: ApiEvidence) => Promise<void> | void;
  onInspectClaimSource?: (claimId: string) => void;
}) {
  const [selectedEvId, setSelectedEvId] = useState<string>(
    audioEvidence[0]?.id || ""
  );
  const [query, setQuery] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selectedEvidence =
    audioEvidence.find((e) => e.id === selectedEvId) || audioEvidence[0];
  const transcript = transcripts.find(
    (tr) => tr.evidence_id === selectedEvidence?.id
  );
  const claimMap = useMemo(
    () => new Map(claims.map((c) => [c.id, c])),
    [claims]
  );

  const waveformBars = useMemo(
    () => deterministicWaveform(selectedEvidence?.id || "echo", 52),
    [selectedEvidence?.id]
  );

  const linkedClaims = useMemo(() => {
    if (!selectedEvidence) return [];
    const ids = new Set<string>();
    claimSources
      .filter((cs) => cs.evidence_id === selectedEvidence.id)
      .forEach((cs) => ids.add(cs.claim_id));
    transcript?.segments?.forEach((seg) =>
      seg.linked_claim_ids?.forEach((cid) => ids.add(cid))
    );
    return Array.from(ids)
      .map((cid) => claimMap.get(cid))
      .filter((c): c is ApiClaim => Boolean(c));
  }, [selectedEvidence, claimSources, transcript, claimMap]);

  if (audioEvidence.length === 0) {
    return (
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 text-sm text-[#94A3B8]">
        No audio testimonies are attached to this exhibition yet.
      </div>
    );
  }

  const activeUrl = selectedEvidence ? audioUrls[selectedEvidence.id] : undefined;
  const effectiveDuration =
    duration ||
    (transcript?.segments?.length
      ? transcript.segments[transcript.segments.length - 1].end_sec
      : 60);
  const progressRatio =
    effectiveDuration > 0
      ? Math.min(1, currentTime / effectiveDuration)
      : 0;

  const filteredSegments = (transcript?.segments || []).filter(
    (seg) =>
      !query.trim() ||
      seg.text.toLowerCase().includes(query.trim().toLowerCase())
  );

  const seekTo = async (seconds: number) => {
    if (selectedEvidence && !audioUrls[selectedEvidence.id]) {
      await onLoadAudioUrl(selectedEvidence);
    }
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
    setCurrentTime(seconds);
  };

  const togglePlay = async () => {
    if (selectedEvidence && !audioUrls[selectedEvidence.id]) {
      await onLoadAudioUrl(selectedEvidence);
    }
    if (!audioRef.current) return;
    audioRef.current.playbackRate = playbackRate;
    if (audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div className="space-y-4 border border-[#F1F5F9]/12 bg-[#101827] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9]/10 pb-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
            <Volume2 className="h-3.5 w-3.5" />
            Memory Echoes Audio Lab
          </div>
          <h3 className="mt-1 text-xl font-medium text-[#F1F5F9]">
            {selectedEvidence?.title}
          </h3>
        </div>

        {/* Audio selector + Search */}
        <div className="flex flex-wrap items-center gap-2">
          {audioEvidence.length > 1 && (
            <select
              aria-label="Select audio recording"
              value={selectedEvidence?.id || ""}
              onChange={(e) => {
                setSelectedEvId(e.target.value);
                setIsPlaying(false);
                setCurrentTime(0);
              }}
              className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
            >
              {audioEvidence.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search spoken transcript..."
              className="border border-[#F1F5F9]/15 bg-[#070B14] py-1.5 pl-8 pr-3 font-mono text-xs text-[#F1F5F9] outline-none focus:border-[#22D3EE]"
            />
          </div>
        </div>
      </div>

      {/* Player Controls + Interactive Waveform */}
      <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/55 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14] hover:bg-[#38E1FA]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />{" "}
                  {activeUrl ? "Play" : "Load & Play"}
                </>
              )}
            </button>
            <span className="font-mono text-xs text-[#94A3B8]">
              {currentTime.toFixed(1)}s / {effectiveDuration.toFixed(1)}s
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="mr-1 font-mono text-[10px] uppercase text-[#94A3B8]">
              Speed:
            </span>
            {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => {
                  setPlaybackRate(spd);
                  if (audioRef.current) audioRef.current.playbackRate = spd;
                }}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] ${
                  playbackRate === spd
                    ? "border-[#22D3EE] bg-[#162033] text-[#22D3EE]"
                    : "border-[#F1F5F9]/12 text-[#94A3B8]"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Clickable Waveform Bars */}
        <div
          className="flex h-16 items-end gap-1 pt-2"
          role="group"
          aria-label="Interactive audio waveform scrubber"
        >
          {waveformBars.map((amp, i) => {
            const barRatio = i / waveformBars.length;
            const passed = barRatio <= progressRatio;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Jump to ${Math.round(barRatio * effectiveDuration)} seconds`}
                onClick={() => seekTo(barRatio * effectiveDuration)}
                className="cursor-pointer flex-1 transition-all"
                style={{
                  height: `${Math.round(amp * 100)}%`,
                  backgroundColor: passed ? "#22D3EE" : "#1E293B",
                }}
              />
            );
          })}
        </div>

        {activeUrl && (
          <audio
            ref={audioRef}
            src={activeUrl}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            controls
            className="w-full h-9"
          />
        )}
      </div>

      {/* Transcript Segments + Linked Claims */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-8">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            Synchronized Timestamped Transcript ({filteredSegments.length} segments)
          </div>
          {transcript ? (
            filteredSegments.length > 0 ? (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredSegments.map((seg, idx) => {
                  const isActive =
                    currentTime >= seg.start_sec &&
                    currentTime <= Math.max(seg.end_sec, seg.start_sec + 1);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => seekTo(seg.start_sec)}
                      className={`cursor-pointer block w-full border p-3 text-left transition-colors ${
                        isActive
                          ? "border-[#22D3EE] bg-[#162033]"
                          : "border-[#F1F5F9]/10 bg-[#070B14] hover:border-[#22D3EE]/45"
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#22D3EE]">
                        <span>
                          [{seg.start_sec.toFixed(1)}s → {seg.end_sec.toFixed(1)}s]
                          {seg.speaker ? ` · ${seg.speaker}` : ""}
                        </span>
                        {isActive && <span>PLAYING</span>}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#F1F5F9]/90">
                        {seg.text}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 text-xs text-[#94A3B8]">
                No transcript segments match &ldquo;{query}&rdquo;.
              </div>
            )
          ) : (
            <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 font-mono text-xs text-[#94A3B8]">
              <FileAudio className="mr-2 inline h-3.5 w-3.5 text-[#22D3EE]" />
              No approved speech-to-text transcript attached yet. Load audio to listen directly.
            </div>
          )}
        </div>

        <div className="space-y-3 lg:col-span-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
            <Sparkles className="h-3.5 w-3.5" />
            Extracted Claims &amp; Key Details
          </div>
          {transcript?.key_details && transcript.key_details.length > 0 && (
            <ul className="space-y-1.5 border border-[#F1F5F9]/10 bg-[#070B14] p-3 text-xs text-[#94A3B8]">
              {transcript.key_details.map((k, idx) => (
                <li key={idx}>• {k}</li>
              ))}
            </ul>
          )}
          {linkedClaims.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onInspectClaimSource?.(c.id)}
              className="cursor-pointer block w-full border border-[#22D3EE]/25 bg-[#070B14] p-3 text-left hover:border-[#22D3EE]"
            >
              <div className="font-mono text-[10px] uppercase text-[#22D3EE]">
                {c.topic || "Extracted Claim"} · {c.status}
              </div>
              <p className="mt-1 text-xs text-[#F1F5F9]">{c.claim_text}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
