"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Edit3,
  FileAudio,
  FileText,
  History,
  Image as ImageIcon,
  Send,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  ApiClientError,
  ApiEvidence,
  ApiExhibitionSummary,
  ApiTestimony,
  ApiTestimonyVersion,
  museumApi,
} from "@/lib/api";

const ALLOWED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
  "txt",
  "md",
  "docx",
  "mp3",
  "wav",
  "m4a",
  "ogg",
  "webm",
];

function ContributeContent() {
  const params = useParams<{ exhibitionId: string }>();
  const exhibitionId = params.exhibitionId;
  const { user, loading: authLoading } = useAuth();

  const [exhibition, setExhibition] = useState<ApiExhibitionSummary | null>(null);
  const [myTestimonies, setMyTestimonies] = useState<ApiTestimony[]>([]);
  const [myEvidence, setMyEvidence] = useState<ApiEvidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Testimony form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [witnessName, setWitnessName] = useState("");
  const [witnessRole, setWitnessRole] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const [submittingMemory, setSubmittingMemory] = useState(false);

  // Version history modal/panel
  const [versionsFor, setVersionsFor] = useState<string | null>(null);
  const [versions, setVersions] = useState<ApiTestimonyVersion[]>([]);

  // Evidence upload form
  const [evTitle, setEvTitle] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evTestimonyId, setEvTestimonyId] = useState("");
  const [evFile, setEvFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, mineT, mineE] = await Promise.all([
        museumApi.getExhibitionDetail(exhibitionId),
        museumApi.listMyTestimonies(exhibitionId),
        museumApi.listMyEvidence(exhibitionId),
      ]);
      setExhibition(detail.exhibition);
      setMyTestimonies(mineT);
      setMyEvidence(mineE);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "You do not have contributor access to this exhibition yet."
      );
    } finally {
      setLoading(false);
    }
  }, [exhibitionId, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      museumApi.getExhibitionDetail(exhibitionId),
      museumApi.listMyTestimonies(exhibitionId),
      museumApi.listMyEvidence(exhibitionId),
    ])
      .then(([detail, mineT, mineE]) => {
        if (!active) return;
        setExhibition(detail.exhibition);
        setMyTestimonies(mineT);
        setMyEvidence(mineE);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "You do not have contributor access to this exhibition yet."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [exhibitionId, user]);

  const handleSubmitTestimony = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmittingMemory(true);
    try {
      if (editingId) {
        await museumApi.updateTestimony(editingId, {
          witness_name: witnessName.trim(),
          witness_role: witnessRole.trim() || undefined,
          summary: summary.trim() || undefined,
          content: content.trim(),
          change_note: changeNote.trim() || undefined,
        });
        setNotice("Memory updated. A new version has been saved in history.");
      } else {
        await museumApi.submitTestimony(exhibitionId, {
          witness_name: witnessName.trim(),
          witness_role: witnessRole.trim() || undefined,
          summary: summary.trim() || undefined,
          content: content.trim(),
        });
        setNotice("Memory submitted for curator review.");
      }

      setEditingId(null);
      setWitnessName("");
      setWitnessRole("");
      setSummary("");
      setContent("");
      setChangeNote("");
      await loadWorkspace();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Submission failed."
      );
    } finally {
      setSubmittingMemory(false);
    }
  };

  const handleLoadVersions = async (testimonyId: string) => {
    try {
      const v = await museumApi.getTestimonyVersions(testimonyId);
      setVersionsFor(testimonyId);
      setVersions(v);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not load history."
      );
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!evFile) {
      setError("Choose a photograph, PDF, document, or audio file first.");
      return;
    }

    const ext = evFile.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError(
        `Unsupported file extension .${ext}. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}`
      );
      return;
    }

    if (evFile.size > 25 * 1024 * 1024) {
      setError("File exceeds the 25 MB upload limit.");
      return;
    }

    const fd = new FormData();
    fd.append("file", evFile);
    fd.append("title", evTitle.trim());
    if (evDesc.trim()) fd.append("description", evDesc.trim());
    if (evTestimonyId) fd.append("testimony_id", evTestimonyId);
    fd.append(
      "metadata_json",
      JSON.stringify({ lastModified: evFile.lastModified })
    );

    setUploading(true);
    setUploadProgress(5);
    try {
      await museumApi.uploadEvidence(exhibitionId, fd, (pct) =>
        setUploadProgress(pct)
      );
      setNotice("Evidence uploaded securely to private storage for review.");
      setEvTitle("");
      setEvDesc("");
      setEvFile(null);
      setUploadProgress(0);
      await loadWorkspace();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Evidence upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEvidence = async (ev: ApiEvidence) => {
    try {
      const signed = await museumApi.getEvidenceSignedUrl(ev.id);
      window.open(signed.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not open file."
      );
    }
  };

  if (authLoading || (user && loading)) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 flex justify-center font-mono text-xs text-[#94A3B8]">
        Loading Contributor Portal...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 px-5 flex justify-center">
        <div className="max-w-md w-full border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-4 h-fit">
          <h1 className="text-2xl font-medium text-[#F1F5F9]">Sign In Required</h1>
          <p className="text-sm text-[#94A3B8]">
            Sign in to submit or edit memories for this exhibition.
          </p>
          <Link
            href={`/sign-in?redirect=/contribute/${exhibitionId}`}
            className="inline-block border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs uppercase text-[#070B14] font-medium"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B14] pt-28 pb-24">
      <div className="mx-auto max-w-[1300px] px-5 sm:px-8 lg:px-12 space-y-10">
        <div className="border-b border-[#F1F5F9]/10 pb-8 space-y-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#22D3EE]" />
            Back to Dashboard
          </Link>

          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#22D3EE]">
            Contributor Portal
          </div>
          <h1 className="text-3xl font-medium text-[#F1F5F9] sm:text-5xl">
            {exhibition?.title || "Share Your Memory"}
          </h1>
          <p className="max-w-2xl text-sm text-[#94A3B8]">
            Write what you remember, upload photos, documents, or voice
            recordings, and track your submission status. Every edit preserves
            prior versions.
          </p>
        </div>

        {error && (
          <div className="border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="border border-[#22D3EE]/45 bg-[#162033] p-4 font-mono text-xs text-[#22D3EE]">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Submit / Edit Memory */}
          <form
            onSubmit={handleSubmitTestimony}
            className="border border-[#F1F5F9]/10 bg-[#101827] p-6 sm:p-8 space-y-5 lg:col-span-7"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-medium text-[#F1F5F9]">
                {editingId ? "Edit Memory (Creates New Version)" : "Submit Written Memory"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setWitnessName("");
                    setWitnessRole("");
                    setSummary("");
                    setContent("");
                  }}
                  className="cursor-pointer font-mono text-xs text-[#22D3EE]"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                value={witnessName}
                onChange={(e) => setWitnessName(e.target.value)}
                placeholder="Your name or witness label *"
                className="border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9]"
              />
              <input
                type="text"
                value={witnessRole}
                onChange={(e) => setWitnessRole(e.target.value)}
                placeholder="Where were you? (e.g., Row C, North Gate)"
                className="border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9]"
              />
            </div>

            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One-sentence summary of what you observed"
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9]"
            />

            <textarea
              rows={5}
              required
              minLength={15}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write everything you remember from that moment—sounds, lighting, timing, or details others disagree on..."
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] p-4 text-sm text-[#F1F5F9]"
            />

            {editingId && (
              <input
                type="text"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Optional note on why your recollection changed"
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-xs text-[#F1F5F9]"
              />
            )}

            <button
              type="submit"
              disabled={submittingMemory}
              className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-6 py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submittingMemory
                ? "Saving..."
                : editingId
                ? "Save New Version"
                : "Submit Memory"}
            </button>
          </form>

          {/* Upload Evidence */}
          <form
            onSubmit={handleUploadEvidence}
            className="border border-[#F1F5F9]/10 bg-[#101827] p-6 sm:p-8 space-y-5 lg:col-span-5"
          >
            <h2 className="text-xl font-medium text-[#F1F5F9]">
              Upload Supporting Evidence
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Supported: JPG, PNG, WebP, PDF, TXT, MD, DOCX, MP3, WAV, M4A, OGG,
              WEBM (up to 25 MB).
            </p>

            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="File title (e.g., Platform ticket stub)"
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9]"
            />

            <textarea
              rows={2}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Short context about when/where this was captured"
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] p-3 text-sm text-[#F1F5F9]"
            />

            {myTestimonies.length > 0 && (
              <select
                aria-label="Link to memory"
                value={evTestimonyId}
                onChange={(e) => setEvTestimonyId(e.target.value)}
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-3 py-2.5 text-xs text-[#F1F5F9]"
              >
                <option value="">Link to written memory (optional)</option>
                {myTestimonies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.witness_name} (v{t.current_version})
                  </option>
                ))}
              </select>
            )}

            <label
              htmlFor="ev-file"
              className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#F1F5F9]/18 bg-[#070B14] p-6 text-center hover:border-[#22D3EE]/60"
            >
              <Upload className="mb-2 h-5 w-5 text-[#22D3EE]" />
              <span className="font-mono text-xs text-[#F1F5F9]">
                {evFile ? evFile.name : "Choose file to upload"}
              </span>
              {evFile && (
                <span className="mt-1 font-mono text-[10px] text-[#94A3B8]">
                  {Math.round(evFile.size / 1024)} KB · {evFile.type || "file"}
                </span>
              )}
              <input
                id="ev-file"
                type="file"
                onChange={(e) => setEvFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>

            {uploading && (
              <div className="space-y-1">
                <div className="h-1.5 w-full bg-[#162033]">
                  <div
                    className="h-full bg-[#22D3EE] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <div className="font-mono text-[10px] text-[#22D3EE]">
                  Uploading {uploadProgress}%
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="cursor-pointer w-full border border-[#22D3EE]/45 bg-[#162033] py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#F1F5F9] hover:bg-[#22D3EE] disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload File"}
            </button>
          </form>
        </div>

        {/* My Submitted Memories & Files */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="border border-[#F1F5F9]/10 bg-[#101827] p-6 space-y-4 lg:col-span-7">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#22D3EE]">
              My Submitted Memories ({myTestimonies.length})
            </h3>

            {myTestimonies.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                You haven&apos;t submitted a memory yet.
              </p>
            ) : (
              <div className="space-y-4">
                {myTestimonies.map((t) => (
                  <div
                    key={t.id}
                    className="border border-[#F1F5F9]/10 bg-[#070B14] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-[#F1F5F9]">
                        {t.witness_name} · v{t.current_version}
                      </span>
                      <span
                        className={`border px-2 py-0.5 uppercase ${
                          t.status === "approved"
                            ? "border-emerald-400/40 text-emerald-300"
                            : t.status === "rejected"
                            ? "border-rose-400/40 text-rose-200"
                            : "border-[#22D3EE]/40 text-[#22D3EE]"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <p className="text-sm text-[#94A3B8]">{t.content}</p>

                    {t.rejection_reason && (
                      <div className="font-mono text-xs text-rose-200">
                        Curator note: {t.rejection_reason}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-4 pt-1 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(t.id);
                          setWitnessName(t.witness_name);
                          setWitnessRole(t.witness_role || "");
                          setSummary(t.summary || "");
                          setContent(t.content);
                        }}
                        className="cursor-pointer inline-flex items-center gap-1 text-[#22D3EE] hover:text-[#F1F5F9]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit Memory
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadVersions(t.id)}
                        className="cursor-pointer inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#F1F5F9]"
                      >
                        <History className="h-3.5 w-3.5" /> Version History
                      </button>
                    </div>

                    {versionsFor === t.id && (
                      <div className="mt-3 space-y-2 border-t border-[#F1F5F9]/10 pt-3">
                        {versions.map((v) => (
                          <div
                            key={v.id}
                            className="bg-[#101827] p-3 font-mono text-[11px] space-y-1"
                          >
                            <div className="flex justify-between text-[#22D3EE]">
                              <span>v{v.version_number}</span>
                              <span>{v.change_note || "Saved"}</span>
                            </div>
                            <p className="text-[#94A3B8]">{v.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#F1F5F9]/10 bg-[#101827] p-6 space-y-4 lg:col-span-5">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#22D3EE]">
              My Uploaded Files ({myEvidence.length})
            </h3>
            {myEvidence.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                No supporting files uploaded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {myEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between border border-[#F1F5F9]/10 bg-[#070B14] p-4"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-3">
                      {ev.evidence_type === "photograph" ? (
                        <ImageIcon className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                      ) : ev.evidence_type === "audio" ? (
                        <FileAudio className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-[#22D3EE]" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm text-[#F1F5F9]">
                          {ev.title}
                        </div>
                        <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          {ev.evidence_type} · {ev.status}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenEvidence(ev)}
                      className="cursor-pointer shrink-0 border border-[#F1F5F9]/15 px-3 py-1 font-mono text-[10px] uppercase text-[#22D3EE]"
                    >
                      Preview
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ContributePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-32 flex justify-center font-mono text-xs text-[#94A3B8]">
          Loading Contributor Portal...
        </div>
      }
    >
      <ContributeContent />
    </Suspense>
  );
}
