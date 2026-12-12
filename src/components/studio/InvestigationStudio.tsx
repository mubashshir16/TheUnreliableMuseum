"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FileText,
  Globe,
  Layers,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import {
  ApiAIResultsResponse,
  ApiClientError,
  ApiDashboardResponse,
  ApiEvidence,
  ApiExhibitionSummary,
  ApiInvitation,
  ApiTestimony,
  museumApi,
} from "@/lib/api";
import { AIAnalysisPanel } from "@/components/dashboard/AIAnalysisPanel";
import type { GallerySpot } from "@/components/exhibition/ExhibitionGallery3D";

const ExhibitionGallery3D = dynamic(
  () =>
    import("@/components/exhibition/ExhibitionGallery3D").then(
      (mod) => mod.ExhibitionGallery3D
    ),
  { ssr: false }
);

const CATEGORIES = [
  "Transit",
  "Performance",
  "Athletics",
  "Architecture",
  "Maritime",
  "Public Record",
];

const STEPS = [
  { id: 1, title: "Create Event" },
  { id: 2, title: "Add Contributors" },
  { id: 3, title: "Upload Evidence" },
  { id: 4, title: "Run AI Analysis" },
  { id: 5, title: "Review Contradictions" },
  { id: 6, title: "Virtual Exhibition" },
  { id: 7, title: "Publish & Share" },
];

export function InvestigationStudio({
  initialExhibitionId,
  initialExhibition,
  userSignedIn,
  onCreatedOrUpdated,
}: {
  initialExhibitionId?: string | null;
  initialExhibition?: ApiExhibitionSummary | null;
  userSignedIn: boolean;
  onCreatedOrUpdated?: (exhibition: ApiExhibitionSummary) => void;
}) {
  const [step, setStep] = useState<number>(1);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const exhibitionId = createdId ?? initialExhibitionId ?? initialExhibition?.id ?? null;
  const [summary, setSummary] = useState<ApiExhibitionSummary | null>(
    initialExhibition ?? null
  );
  const [dashboard, setDashboard] = useState<ApiDashboardResponse | null>(null);
  const [testimonies, setTestimonies] = useState<ApiTestimony[]>([]);
  const [evidence, setEvidence] = useState<ApiEvidence[]>([]);
  const [invitations, setInvitations] = useState<ApiInvitation[]>([]);
  const [aiResults, setAiResults] = useState<ApiAIResultsResponse | null>(null);

  // Step 1: Event Metadata
  const [title, setTitle] = useState(initialExhibition?.title || "");
  const [subtitle, setSubtitle] = useState(initialExhibition?.subtitle || "");
  const [eventDate, setEventDate] = useState(initialExhibition?.event_date || "");
  const [location, setLocation] = useState(initialExhibition?.location || "");
  const [category, setCategory] = useState(initialExhibition?.category || "Transit");
  const [description, setDescription] = useState(initialExhibition?.description || "");
  const [curatorialNote, setCuratorialNote] = useState(
    initialExhibition?.curatorial_note || ""
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverProgress, setCoverProgress] = useState<number | null>(null);

  // Step 2: Contributors
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"contributor" | "curator">(
    "contributor"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Step 3: Curator / Author Inline Witness + Evidence Submission
  const [witnessName, setWitnessName] = useState("");
  const [witnessRole, setWitnessRole] = useState("Observer");
  const [witnessContent, setWitnessContent] = useState("");
  const [evTitle, setEvTitle] = useState("");
  const [evType, setEvType] = useState<"photograph" | "pdf" | "document" | "audio">(
    "photograph"
  );
  const [evFile, setEvFile] = useState<File | null>(null);
  const [evProgress, setEvProgress] = useState<number | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWorkspace = useCallback(async (id: string) => {
    try {
      const [detail, dash, invs, aiRes] = await Promise.all([
        museumApi.getExhibitionDetail(id),
        museumApi.getDashboard(id).catch(() => null),
        museumApi.listInvitations(id).catch(() => []),
        museumApi.getAIResults(id).catch(() => null),
      ]);
      setSummary(detail.exhibition);
      setTestimonies(detail.testimonies);
      setEvidence(detail.evidence);
      setDashboard(dash);
      setInvitations(invs);
      setAiResults(aiRes);

      setTitle(detail.exhibition.title);
      setSubtitle(detail.exhibition.subtitle || "");
      setEventDate(detail.exhibition.event_date || "");
      setLocation(detail.exhibition.location || "");
      setCategory(detail.exhibition.category || "Transit");
      setDescription(detail.exhibition.description);
      setCuratorialNote(detail.exhibition.curatorial_note || "");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load investigation workspace."
      );
    }
  }, []);

  useEffect(() => {
    if (!exhibitionId || !userSignedIn) return;
    let active = true;
    Promise.all([
      museumApi.getExhibitionDetail(exhibitionId),
      museumApi.getDashboard(exhibitionId).catch(() => null),
      museumApi.listInvitations(exhibitionId).catch(() => []),
      museumApi.getAIResults(exhibitionId).catch(() => null),
    ])
      .then(([detail, dash, invs, aiRes]) => {
        if (!active) return;
        setSummary(detail.exhibition);
        setTestimonies(detail.testimonies);
        setEvidence(detail.evidence);
        setDashboard(dash);
        setInvitations(invs);
        setAiResults(aiRes);

        setTitle(detail.exhibition.title);
        setSubtitle(detail.exhibition.subtitle || "");
        setEventDate(detail.exhibition.event_date || "");
        setLocation(detail.exhibition.location || "");
        setCategory(detail.exhibition.category || "Transit");
        setDescription(detail.exhibition.description);
        setCuratorialNote(detail.exhibition.curatorial_note || "");
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Unable to load investigation workspace."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [exhibitionId, userSignedIn]);

  const handleSaveStep1 = async (advance: boolean) => {
    if (!userSignedIn) {
      setError("Sign in first to save a live investigation.");
      return;
    }
    if (title.trim().length < 2 || description.trim().length < 5) {
      setError("Provide an event title and at least a brief investigation summary.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      let current: ApiExhibitionSummary;
      if (!exhibitionId) {
        current = await museumApi.createExhibition({
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          description: description.trim(),
          curatorial_note: curatorialNote.trim() || undefined,
          event_date: eventDate.trim() || undefined,
          location: location.trim() || undefined,
          category,
          status: "draft",
        });
        setCreatedId(current.id);
      } else {
        current = await museumApi.updateExhibition(exhibitionId, {
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          description: description.trim(),
          curatorial_note: curatorialNote.trim() || undefined,
          event_date: eventDate.trim() || undefined,
          location: location.trim() || undefined,
          category,
        });
      }

      if (coverFile) {
        await museumApi.uploadCover(current.id, coverFile, (pct) =>
          setCoverProgress(pct)
        );
        setCoverFile(null);
        setCoverProgress(null);
      }

      setSummary(current);
      onCreatedOrUpdated?.(current);
      await loadWorkspace(current.id);
      setNotice("Event draft saved to Supabase.");
      if (advance) setStep(2);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not save event draft."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exhibitionId) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await museumApi.createInvitation(exhibitionId, {
        email: inviteEmail.trim() || undefined,
        role: inviteRole,
        max_uses: 10,
        expires_in_days: 14,
      });
      setInviteEmail("");
      await loadWorkspace(exhibitionId);
      setNotice("Invitation link generated.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Invite failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddTestimony = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exhibitionId) return;
    setError(null);
    setBusy(true);
    try {
      const created = await museumApi.submitTestimony(exhibitionId, {
        witness_name: witnessName.trim(),
        witness_role: witnessRole.trim() || "Observer",
        content: witnessContent.trim(),
      });
      await museumApi.reviewTestimony(created.id, { decision: "approved" });
      setWitnessName("");
      setWitnessContent("");
      await loadWorkspace(exhibitionId);
      setNotice("Witness testimony recorded and approved for analysis.");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Testimony submission failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exhibitionId || !evFile) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("title", evTitle.trim() || evFile.name);
      fd.append("evidence_type", evType);
      fd.append("file", evFile);
      const uploaded = await museumApi.uploadEvidence(exhibitionId, fd, (pct) =>
        setEvProgress(pct)
      );
      await museumApi.reviewEvidence(uploaded.id, { decision: "approved" });
      setEvTitle("");
      setEvFile(null);
      setEvProgress(null);
      await loadWorkspace(exhibitionId);
      setNotice("Evidence uploaded, verified, and approved.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAllAI = async () => {
    if (!exhibitionId) return;
    setBusy(true);
    setError(null);
    try {
      await museumApi.reviewAIOutputs(exhibitionId, {
        decision: "approved",
        target_type: "all",
      });
      await loadWorkspace(exhibitionId);
      setNotice("All AI claims, contradictions, timelines, and 3D layouts approved.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (nextStatus: "published" | "draft") => {
    if (!exhibitionId) return;
    setBusy(true);
    setError(null);
    try {
      const upd = await museumApi.updateExhibition(exhibitionId, {
        status: nextStatus,
      });
      setSummary(upd);
      onCreatedOrUpdated?.(upd);
      setNotice(
        nextStatus === "published"
          ? "Investigation published! Public URLs and Virtual Museum room are now live."
          : "Investigation reverted to private draft."
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Status update failed.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const spots =
    ((aiResults?.gallery_3d_manifest?.content as { spots?: GallerySpot[] })
      ?.spots as GallerySpot[] | undefined) || [];

  const shareExhibitUrl =
    typeof window !== "undefined" && summary
      ? `${window.location.origin}/exhibitions/${summary.slug}`
      : summary
      ? `/exhibitions/${summary.slug}`
      : "";
  const shareMuseumUrl =
    typeof window !== "undefined" && summary
      ? `${window.location.origin}/museum/${summary.slug}`
      : summary
      ? `/museum/${summary.slug}`
      : "";

  return (
    <div className="space-y-6">
      {/* 7-Step Progress Stepper */}
      <nav
        aria-label="Investigation Studio Progress"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
      >
        {STEPS.map((s) => {
          const locked = s.id > 1 && !exhibitionId;
          const active = step === s.id;
          const completed =
            (s.id === 1 && Boolean(exhibitionId)) ||
            (s.id === 2 && (dashboard?.members.length || 0) >= 1) ||
            (s.id === 3 && (testimonies.length > 0 || evidence.length > 0)) ||
            (s.id === 4 && (aiResults?.claims.length || 0) > 0) ||
            (s.id === 5 &&
              Boolean(
                aiResults?.claims.some((c) => c.review_status === "approved")
              )) ||
            (s.id === 6 && spots.length > 0) ||
            (s.id === 7 && summary?.status === "published");

          return (
            <button
              key={s.id}
              type="button"
              disabled={locked}
              onClick={() => setStep(s.id)}
              className={`cursor-pointer border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                active
                  ? "border-[#22D3EE] bg-[#101827] text-[#F1F5F9]"
                  : completed
                  ? "border-[#34D399]/35 bg-[#101827]/70 text-[#F1F5F9] hover:border-[#22D3EE]/50"
                  : "border-[#F1F5F9]/10 bg-[#070B14] text-[#94A3B8] hover:border-[#F1F5F9]/25"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase">
                <span className={active ? "text-[#22D3EE]" : completed ? "text-[#34D399]" : ""}>
                  Step 0{s.id}
                </span>
                {completed && <Check className="h-3 w-3 text-[#34D399]" />}
              </div>
              <div className="mt-1 text-xs font-medium leading-snug">
                {s.title}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Alerts */}
      {error && (
        <div className="border border-[#FB7185]/45 bg-[#FB7185]/10 px-4 py-3 font-mono text-xs text-[#FB7185]">
          {error}
        </div>
      )}
      {notice && (
        <div className="border border-[#34D399]/40 bg-[#34D399]/10 px-4 py-3 font-mono text-xs text-[#34D399]">
          {notice}
        </div>
      )}

      {/* Step Content Container */}
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Step 01 · Event Definition
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Define Investigation Scope
                </h2>
              </div>
              {summary && (
                <span className="border border-[#F1F5F9]/15 px-2.5 py-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                  Status: {summary.status}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="studio-title"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Event Title *
                </label>
                <input
                  id="studio-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., North Pier Signal Failure — 23:42"
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="studio-subtitle"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  One-Line Brief
                </label>
                <input
                  id="studio-subtitle"
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Key tension or factual discrepancy under review"
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studio-date"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Event Date
                </label>
                <input
                  id="studio-date"
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="e.g., Nov 18, 2026"
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studio-location"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Location
                </label>
                <input
                  id="studio-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Central Station Platform 4"
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studio-cat"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Category
                </label>
                <select
                  id="studio-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studio-cover"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Cover Photograph (Optional)
                </label>
                <input
                  id="studio-cover"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 font-mono text-xs text-[#94A3B8]"
                />
                {coverProgress !== null && (
                  <div className="font-mono text-[10px] text-[#22D3EE]">
                    Uploading cover: {coverProgress}%
                  </div>
                )}
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="studio-desc"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Investigation Description *
                </label>
                <textarea
                  id="studio-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the shared moment, known gaps, and questions witnesses disagree upon..."
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] p-3.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label
                  htmlFor="studio-note"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
                >
                  Curatorial / Methodological Note
                </label>
                <input
                  id="studio-note"
                  type="text"
                  value={curatorialNote}
                  onChange={(e) => setCuratorialNote(e.target.value)}
                  placeholder="Optional verification standards or constraints for contributors"
                  className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9]/10 pt-5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveStep1(false)}
                className="cursor-pointer border border-[#F1F5F9]/20 bg-[#070B14] px-4 py-2.5 font-mono text-xs uppercase text-[#F1F5F9] hover:border-[#22D3EE] disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save Draft"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveStep1(true)}
                className="cursor-pointer inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14] hover:bg-[#38E1FA] disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                {exhibitionId ? "Save & Next: Contributors" : "Create Event & Continue"}
              </button>
            </div>
          </div>
        )}

        {step === 2 && exhibitionId && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Step 02 · Contributor Invitations
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Invite Witnesses &amp; Collaborators
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
              >
                Next: Upload Evidence <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateInvite}
              className="grid grid-cols-1 gap-3 border border-[#F1F5F9]/10 bg-[#070B14] p-4 sm:grid-cols-12"
            >
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Optional contributor email"
                className="sm:col-span-6 border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "contributor" | "curator")
                }
                className="sm:col-span-3 border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
              >
                <option value="contributor">Contributor</option>
                <option value="curator">Co-Curator</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="cursor-pointer sm:col-span-3 inline-flex items-center justify-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
              >
                <Plus className="h-3.5 w-3.5" />
                Generate Link
              </button>
            </form>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Active Invite Links ({invitations.length})
                </div>
                {invitations.map((inv) => {
                  const link =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/invite/${inv.token}`
                      : `/invite/${inv.token}`;
                  return (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-3 border border-[#F1F5F9]/10 bg-[#070B14] p-3"
                    >
                      <div className="min-w-0 font-mono text-xs">
                        <div className="truncate text-[#F1F5F9]">{link}</div>
                        <div className="text-[10px] text-[#94A3B8]">
                          Role: {inv.role} · Uses: {inv.use_count}/{inv.max_uses}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(inv.id, link)}
                        className="cursor-pointer shrink-0 border border-[#F1F5F9]/15 px-2.5 py-1 font-mono text-[10px] text-[#22D3EE]"
                      >
                        {copiedKey === inv.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Team Members ({dashboard?.members.length || 0})
                </div>
                {dashboard?.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between border border-[#F1F5F9]/10 bg-[#070B14] p-3 text-xs"
                  >
                    <span className="flex items-center gap-2 text-[#F1F5F9]">
                      <Users className="h-3.5 w-3.5 text-[#22D3EE]" />
                      {m.display_name || m.email || m.user_id}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#34D399]">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && exhibitionId && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Step 03 · Evidence &amp; Testimonies
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Add Testimonies &amp; Material Evidence
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
              >
                Next: Run AI Analysis <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleAddTestimony}
                className="space-y-3 border border-[#F1F5F9]/10 bg-[#070B14] p-5"
              >
                <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
                  <FileText className="h-3.5 w-3.5" /> Add Witness Account
                </div>
                <input
                  type="text"
                  required
                  value={witnessName}
                  onChange={(e) => setWitnessName(e.target.value)}
                  placeholder="Witness Name *"
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={witnessRole}
                  onChange={(e) => setWitnessRole(e.target.value)}
                  placeholder="Role or Vantage (e.g. Gate Guard)"
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
                />
                <textarea
                  required
                  rows={4}
                  value={witnessContent}
                  onChange={(e) => setWitnessContent(e.target.value)}
                  placeholder="Enter full firsthand testimony..."
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] p-3 text-xs text-[#F1F5F9]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer w-full bg-[#22D3EE] py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
                >
                  Save &amp; Approve Testimony
                </button>
              </form>

              <form
                onSubmit={handleUploadEvidence}
                className="space-y-3 border border-[#F1F5F9]/10 bg-[#070B14] p-5"
              >
                <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
                  <Upload className="h-3.5 w-3.5" /> Upload Photograph / PDF / Audio
                </div>
                <input
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Artifact Title"
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
                />
                <select
                  value={evType}
                  onChange={(e) =>
                    setEvType(
                      e.target.value as "photograph" | "pdf" | "document" | "audio"
                    )
                  }
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 text-xs text-[#F1F5F9]"
                >
                  <option value="photograph">Photograph</option>
                  <option value="pdf">PDF Document</option>
                  <option value="audio">Audio Recording</option>
                  <option value="document">Text / Other Document</option>
                </select>
                <input
                  type="file"
                  required
                  onChange={(e) => setEvFile(e.target.files?.[0] || null)}
                  className="w-full border border-[#F1F5F9]/14 bg-[#101827] px-3 py-2 font-mono text-xs text-[#94A3B8]"
                />
                {evProgress !== null && (
                  <div className="font-mono text-[10px] text-[#22D3EE]">
                    Uploading artifact: {evProgress}%
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy || !evFile}
                  className="cursor-pointer w-full bg-[#22D3EE] py-2 font-mono text-xs font-medium uppercase text-[#070B14] disabled:opacity-50"
                >
                  Upload &amp; Approve Evidence
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 font-mono text-xs">
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4">
                Testimonies Collected: <strong className="text-[#34D399]">{testimonies.length}</strong>
              </div>
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4">
                Evidence Files Stored: <strong className="text-[#22D3EE]">{evidence.length}</strong>
              </div>
            </div>
          </div>
        )}

        {step === 4 && exhibitionId && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Step 04 · Generative AI Pipeline
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Run Contradiction, Multimodal, Audio &amp; Embedding Engines
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
              >
                Next: Review Contradictions <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <AIAnalysisPanel
              exhibitionId={exhibitionId}
              evidence={evidence}
              onAfterReview={() => loadWorkspace(exhibitionId)}
            />
          </div>
        )}

        {step === 5 && exhibitionId && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FB7185]">
                  Step 05 · Contradiction &amp; Claim Gate
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Review &amp; Approve Extracted Contradictions
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApproveAllAI}
                  className="cursor-pointer inline-flex items-center gap-1.5 border border-[#34D399] bg-[#34D399]/15 px-4 py-2 font-mono text-xs uppercase text-[#34D399] hover:bg-[#34D399] hover:text-[#070B14]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve All AI Findings
                </button>
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
                >
                  Next: 3D Exhibition <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {!aiResults || aiResults.contradictions.length === 0 ? (
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-6 font-mono text-xs text-[#94A3B8]">
                Run Step 04 AI analysis first (with at least one witness account) to populate extracted contradictions and claims.
              </div>
            ) : (
              <div className="space-y-3">
                {aiResults.contradictions.map((c) => (
                  <div
                    key={c.id}
                    className="border border-[#FB7185]/35 bg-[#070B14] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-[#FB7185]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {c.relationship_class.replace("_", " ").toUpperCase()} ({c.contradiction_type})
                      </span>
                      <span className="border border-[#F1F5F9]/15 px-2 py-0.5 text-[10px] uppercase text-[#F1F5F9]">
                        Review: {c.review_status}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#F1F5F9]/90">
                      {c.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 6 && exhibitionId && summary && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9]/10 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Step 06 · 3D Spatial Synthesis
                </div>
                <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Generate &amp; Preview Virtual Exhibition
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/museum/${summary.slug}`}
                  className="inline-flex items-center gap-1.5 border border-[#22D3EE]/50 px-4 py-2 font-mono text-xs uppercase text-[#22D3EE] hover:bg-[#22D3EE]/12"
                >
                  <Box className="h-3.5 w-3.5" />
                  Launch Fullscreen 3D Room
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(7)}
                  className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
                >
                  Next: Publish &amp; Share <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {spots.length > 0 ? (
              <ExhibitionGallery3D roomTitle={summary.title} spots={spots} />
            ) : (
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-6 font-mono text-xs text-[#94A3B8]">
                Run Step 04 AI analysis to generate spatial coordinates, or open the interactive 3D Virtual Museum room directly via the button above using your approved evidence and testimonies.
              </div>
            )}
          </div>
        )}

        {step === 7 && exhibitionId && summary && (
          <div className="space-y-6">
            <div className="border-b border-[#F1F5F9]/10 pb-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#34D399]">
                Step 07 · Release &amp; Distribution
              </div>
              <h2 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                Publish Investigation &amp; Share Digital Museum
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="border border-[#F1F5F9]/12 bg-[#070B14] p-5 space-y-4">
                <div className="font-mono text-xs uppercase text-[#94A3B8]">
                  Current Visibility:{" "}
                  <span
                    className={
                      summary.status === "published"
                        ? "text-[#34D399]"
                        : "text-[#FB7185]"
                    }
                  >
                    {summary.status.toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleTogglePublish(
                        summary.status === "published" ? "draft" : "published"
                      )
                    }
                    className="cursor-pointer inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {summary.status === "published"
                      ? "Revert to Private Draft"
                      : "Publish Live Now"}
                  </button>
                  <Link
                    href={`/dashboard?exhibit=${summary.id}`}
                    className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/20 px-4 py-2.5 font-mono text-xs uppercase text-[#F1F5F9]"
                  >
                    Open Full Workspace
                  </Link>
                </div>
              </div>

              <div className="border border-[#F1F5F9]/12 bg-[#070B14] p-5 space-y-3 font-mono text-xs">
                <div className="flex items-center gap-1.5 uppercase text-[#22D3EE]">
                  <Share2 className="h-3.5 w-3.5" /> Shareable Links
                </div>
                <div className="flex items-center justify-between gap-2 border border-[#F1F5F9]/10 bg-[#101827] px-3 py-2">
                  <span className="truncate text-[#94A3B8]">{shareExhibitUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyText("exhibit", shareExhibitUrl)}
                    className="cursor-pointer shrink-0 text-[#22D3EE]"
                  >
                    {copiedKey === "exhibit" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 border border-[#F1F5F9]/10 bg-[#101827] px-3 py-2">
                  <span className="truncate text-[#94A3B8]">{shareMuseumUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyText("museum", shareMuseumUrl)}
                    className="cursor-pointer shrink-0 text-[#22D3EE]"
                  >
                    {copiedKey === "museum" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Capability Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F1F5F9]/10 bg-[#070B14] px-5 py-3 font-mono text-[11px] text-[#94A3B8]">
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#22D3EE]" />
          Draft saving &amp; role-based permissions powered by Supabase + FastAPI
        </span>
        <span className="inline-flex items-center gap-2">
          <Cpu className="h-3.5 w-3.5 text-[#34D399]" />
          <Layers className="h-3.5 w-3.5 text-[#22D3EE]" />
          Gemini Contradiction Engine &amp; 3D Reconstruction
        </span>
      </div>
    </div>
  );
}
