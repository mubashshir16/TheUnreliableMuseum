"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  Eye,
  FileText,
  GitBranch,
  Globe,
  Layers,
  LayoutDashboard,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  Settings,
  SplitSquareHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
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
import { InvestigationStudio } from "@/components/studio/InvestigationStudio";
import { LiveContradictionGraph } from "@/components/exhibition/LiveContradictionGraph";
import { FragmentedTimelineViewer } from "@/components/exhibition/FragmentedTimelineViewer";
import { ParallelRealityViewer } from "@/components/exhibition/ParallelRealityViewer";
import { MuseumAIGuide } from "@/components/exhibition/MuseumAIGuide";
import type { GallerySpot } from "@/components/exhibition/ExhibitionGallery3D";

const ExhibitionGallery3D = dynamic(
  () =>
    import("@/components/exhibition/ExhibitionGallery3D").then(
      (mod) => mod.ExhibitionGallery3D
    ),
  { ssr: false }
);

type WorkspaceView =
  | "overview"
  | "studio"
  | "evidence"
  | "contributors"
  | "ai"
  | "graph"
  | "timeline"
  | "parallel"
  | "museum"
  | "assistant"
  | "settings";

const SIDEBAR_ITEMS: {
  id: WorkspaceView;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "studio", label: "7-Step Studio", icon: Layers },
  { id: "evidence", label: "Evidence", icon: FileText },
  { id: "contributors", label: "Contributors", icon: Users },
  { id: "ai", label: "AI Analysis", icon: Cpu },
  { id: "graph", label: "Contradiction Map", icon: GitBranch },
  { id: "timeline", label: "Timeline", icon: Clock },
  { id: "parallel", label: "Parallel Realities", icon: SplitSquareHorizontal },
  { id: "museum", label: "Virtual Museum", icon: Box },
  { id: "assistant", label: "AI Assistant", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];

function DashboardContent() {
  const searchParams = useSearchParams();
  const initialExhibitId = searchParams.get("exhibit");
  const { user, loading: authLoading, configured } = useAuth();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<WorkspaceView>("overview");
  const [exhibitions, setExhibitions] = useState<ApiExhibitionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialExhibitId);
  const [dashboard, setDashboard] = useState<ApiDashboardResponse | null>(null);
  const [testimonies, setTestimonies] = useState<ApiTestimony[]>([]);
  const [evidence, setEvidence] = useState<ApiEvidence[]>([]);
  const [invitations, setInvitations] = useState<ApiInvitation[]>([]);
  const [aiResults, setAiResults] = useState<ApiAIResultsResponse | null>(null);

  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Settings form
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  // Invites & moderation
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"contributor" | "curator">(
    "contributor"
  );
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
  const [previewUrl, setPreviewUrl] = useState<{
    title: string;
    url: string;
    mime: string;
  } | null>(null);

  const loadExhibitions = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const list = await museumApi.listMyExhibitions();
      setExhibitions(list);
      setSelectedId((prev) => {
        if (prev && list.some((e) => e.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load your investigations."
      );
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  const loadSelectedDashboard = useCallback(async (exId: string) => {
    setLoadingDetail(true);
    try {
      const [detail, aiRes] = await Promise.all([
        museumApi.getExhibitionDetail(exId),
        museumApi.getAIResults(exId).catch(() => null),
      ]);
      setTestimonies(detail.testimonies);
      setEvidence(detail.evidence);
      setAiResults(aiRes);

      setEditTitle(detail.exhibition.title);
      setEditLocation(detail.exhibition.location || "");
      setEditDate(detail.exhibition.event_date || "");
      setEditDescription(detail.exhibition.description);

      if (detail.exhibition.user_role === "curator") {
        const [dashData, inviteList] = await Promise.all([
          museumApi.getDashboard(exId),
          museumApi.listInvitations(exId),
        ]);
        setDashboard(dashData);
        setInvitations(inviteList);
      } else {
        setDashboard(null);
        setInvitations([]);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to load investigation workspace."
      );
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    museumApi
      .listMyExhibitions()
      .then((list) => {
        if (!active) return;
        setExhibitions(list);
        setSelectedId((prev) => {
          if (prev && list.some((e) => e.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load your investigations."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!selectedId || !userId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingDetail(true);
    });
    Promise.all([
      museumApi.getExhibitionDetail(selectedId),
      museumApi.getAIResults(selectedId).catch(() => null),
    ])
      .then(async ([detail, aiRes]) => {
        if (!active) return;
        setTestimonies(detail.testimonies);
        setEvidence(detail.evidence);
        setAiResults(aiRes);
        setEditTitle(detail.exhibition.title);
        setEditLocation(detail.exhibition.location || "");
        setEditDate(detail.exhibition.event_date || "");
        setEditDescription(detail.exhibition.description);

        if (detail.exhibition.user_role === "curator") {
          const [dashData, inviteList] = await Promise.all([
            museumApi.getDashboard(selectedId),
            museumApi.listInvitations(selectedId),
          ]);
          if (active) {
            setDashboard(dashData);
            setInvitations(inviteList);
          }
        } else {
          setDashboard(null);
          setInvitations([]);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Failed to load investigation workspace."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, userId]);

  const selectedSummary = exhibitions.find((e) => e.id === selectedId) ?? null;

  const handleTogglePublish = async () => {
    if (!selectedSummary) return;
    const nextStatus =
      selectedSummary.status === "published" ? "draft" : "published";
    setStatusNotice(null);
    try {
      await museumApi.updateExhibition(selectedSummary.id, {
        status: nextStatus,
      });
      setStatusNotice(
        nextStatus === "published"
          ? "Investigation published. Approved accounts and 3D room are now public."
          : "Investigation returned to private draft."
      );
      await loadExhibitions();
      await loadSelectedDashboard(selectedSummary.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Update failed.");
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary) return;
    setSavingMeta(true);
    setStatusNotice(null);
    try {
      await museumApi.updateExhibition(selectedSummary.id, {
        title: editTitle.trim(),
        location: editLocation.trim() || undefined,
        event_date: editDate.trim() || undefined,
        description: editDescription.trim(),
      });
      setStatusNotice("Investigation details saved.");
      await loadExhibitions();
      await loadSelectedDashboard(selectedSummary.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Save failed.");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary) return;
    try {
      await museumApi.createInvitation(selectedSummary.id, {
        email: inviteEmail.trim() || undefined,
        role: inviteRole,
        expires_in_days: 14,
        max_uses: 10,
      });
      setInviteEmail("");
      setStatusNotice("Invitation link generated.");
      await loadSelectedDashboard(selectedSummary.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Invite failed.");
    }
  };

  const handleReviewTestimony = async (
    id: string,
    decision: "approved" | "rejected"
  ) => {
    if (!selectedSummary) return;
    try {
      await museumApi.reviewTestimony(id, {
        decision,
        rejection_reason:
          decision === "rejected"
            ? rejectReason[id] || "Needs clarification"
            : undefined,
      });
      await loadSelectedDashboard(selectedSummary.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Review failed.");
    }
  };

  const handleReviewEvidence = async (
    id: string,
    decision: "approved" | "rejected"
  ) => {
    if (!selectedSummary) return;
    try {
      await museumApi.reviewEvidence(id, {
        decision,
        rejection_reason:
          decision === "rejected"
            ? rejectReason[id] || "Needs clarification"
            : undefined,
      });
      await loadSelectedDashboard(selectedSummary.id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Review failed.");
    }
  };

  const handleInspectEvidence = async (item: ApiEvidence) => {
    try {
      const signed = await museumApi.getEvidenceSignedUrl(item.id);
      setPreviewUrl({
        title: item.title,
        url: signed.signed_url,
        mime: item.mime_type,
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not open file preview."
      );
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-28 flex justify-center font-mono text-xs text-[#94A3B8]">
        Loading Investigation Workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-28 px-5 flex justify-center">
        <div className="max-w-md w-full border border-[#F1F5F9]/14 bg-[#101827] p-8 space-y-5 h-fit">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
            <Lock className="h-4 w-4" />
            Workspace Authentication Required
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#F1F5F9]">
            Sign In to Open Your Workspace
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {configured
              ? "Manage investigations, contributor permissions, evidence moderation, AI contradiction graphs, and 3D exhibitions."
              : "Configure Supabase in .env.local to authenticate."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/sign-in?redirect=/dashboard"
              className="inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
            >
              Sign In
            </Link>
            <Link
              href="/#interactive-demo"
              className="inline-flex items-center gap-2 border border-[#F1F5F9]/15 px-4 py-2.5 font-mono text-xs uppercase text-[#F1F5F9]"
            >
              Try Demo Instead
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const gallerySpots =
    ((aiResults?.gallery_3d_manifest?.content as { spots?: GallerySpot[] })
      ?.spots as GallerySpot[] | undefined) || [];

  return (
    <div className="min-h-screen bg-[#070B14] pt-18 flex flex-col lg:flex-row">
      {/* Mobile / Tablet Compact Workspace Bar */}
      <div className="lg:hidden border-b border-[#F1F5F9]/10 bg-[#101827] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <select
            aria-label="Select Active Investigation"
            value={selectedId || ""}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-0 flex-1 border border-[#F1F5F9]/14 bg-[#070B14] px-2.5 py-2 font-mono text-xs text-[#F1F5F9]"
          >
            {exhibitions.length === 0 && (
              <option value="">No investigations yet</option>
            )}
            {exhibitions.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({ex.status})
              </option>
            ))}
          </select>
          <Link
            href="/create"
            className="shrink-0 inline-flex items-center gap-1 bg-[#22D3EE] px-3 py-2 font-mono text-[11px] font-medium uppercase text-[#070B14]"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Link>
        </div>

        <nav aria-label="Mobile Dashboard Modules" className="flex flex-wrap gap-1.5">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`cursor-pointer inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors ${
                  active
                    ? "border-[#22D3EE] bg-[#070B14] text-[#22D3EE]"
                    : "border-[#F1F5F9]/12 bg-[#070B14]/50 text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/12 bg-[#070B14]/50 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <UserCheck className="h-3 w-3 text-[#22D3EE]" />
            <span>Profile</span>
          </Link>
        </nav>
      </div>

      {/* Collapsible Desktop Application Sidebar */}
      <aside
        className={`hidden lg:flex sticky top-18 h-[calc(100vh-4.5rem)] shrink-0 border-r border-[#F1F5F9]/10 bg-[#101827] flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? "w-16" : "w-64"
        }`}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            {!sidebarCollapsed && (
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                Workspace
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className="cursor-pointer border border-[#F1F5F9]/14 bg-[#070B14] p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {!sidebarCollapsed && (
            <div className="space-y-2 border-b border-[#F1F5F9]/10 pb-2.5">
              <label
                htmlFor="dash-exhibit-select"
                className="block font-mono text-[10px] uppercase text-[#94A3B8]"
              >
                Active Investigation ({exhibitions.length})
              </label>
              <select
                id="dash-exhibit-select"
                value={selectedId || ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full border border-[#F1F5F9]/14 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
              >
                {exhibitions.length === 0 && (
                  <option value="">No investigations yet</option>
                )}
                {exhibitions.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.status})
                  </option>
                ))}
              </select>
              <Link
                href="/create"
                className="flex w-full items-center justify-center gap-1.5 bg-[#22D3EE] py-1.5 font-mono text-[11px] font-medium uppercase text-[#070B14]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Investigation
              </Link>
            </div>
          )}

          <nav aria-label="Dashboard Modules" className="space-y-0.5">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  title={item.label}
                  className={`cursor-pointer flex w-full items-center gap-3 px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors ${
                    active
                      ? "border-l-2 border-[#22D3EE] bg-[#070B14] text-[#22D3EE]"
                      : "text-[#94A3B8] hover:bg-[#070B14]/50 hover:text-[#F1F5F9]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#F1F5F9]/10 p-3">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 px-2 py-2 font-mono text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <UserCheck className="h-4 w-4 shrink-0 text-[#22D3EE]" />
            {!sidebarCollapsed && <span className="truncate">Account Settings</span>}
          </Link>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 p-6 sm:p-8 lg:p-10 space-y-6">
        {error && (
          <div className="border border-[#FB7185]/45 bg-[#FB7185]/10 px-4 py-3 font-mono text-xs text-[#FB7185]">
            {error}
          </div>
        )}
        {statusNotice && (
          <div className="border border-[#34D399]/40 bg-[#34D399]/10 px-4 py-3 font-mono text-xs text-[#34D399]">
            {statusNotice}
          </div>
        )}

        {!selectedSummary ? (
          <div className="border border-[#F1F5F9]/12 bg-[#101827] p-10 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#F1F5F9]">
              {loadingList ? "Loading Investigations..." : "No Investigations Yet"}
            </h1>
            <p className="text-sm text-[#94A3B8]">
              Launch your first investigation in the 7-Step Studio to upload
              testimonies, evidence, and generate AI reconstructions.
            </p>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
            >
              <Plus className="h-4 w-4" />
              Create an Investigation
            </Link>
          </div>
        ) : (
          <>
            {/* Top Context Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9]/10 pb-5">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  <span>{selectedSummary.category}</span>
                  <span>·</span>
                  <span
                    className={
                      selectedSummary.status === "published"
                        ? "text-[#34D399]"
                        : "text-[#94A3B8]"
                    }
                  >
                    {selectedSummary.status}
                  </span>
                  <span>·</span>
                  <span className="text-[#94A3B8]">
                    Role: {selectedSummary.user_role || "member"}
                  </span>
                </div>
                <h1 className="mt-1 font-display text-3xl font-semibold text-[#F1F5F9]">
                  {selectedSummary.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/exhibitions/${selectedSummary.slug}`}
                  className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/16 bg-[#101827] px-3.5 py-2 font-mono text-xs uppercase text-[#F1F5F9] hover:border-[#22D3EE]"
                >
                  <Eye className="h-3.5 w-3.5 text-[#22D3EE]" />
                  Public View
                </Link>
                <Link
                  href={`/museum/${selectedSummary.slug}`}
                  className="inline-flex items-center gap-1.5 border border-[#22D3EE]/50 bg-[#101827] px-3.5 py-2 font-mono text-xs uppercase text-[#22D3EE] hover:bg-[#22D3EE] hover:text-[#070B14]"
                >
                  <Box className="h-3.5 w-3.5" />
                  3D Museum
                </Link>
                {selectedSummary.user_role === "curator" && (
                  <button
                    type="button"
                    onClick={handleTogglePublish}
                    className="cursor-pointer inline-flex items-center gap-1.5 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14] hover:bg-[#38E1FA]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {selectedSummary.status === "published"
                      ? "Unpublish"
                      : "Publish"}
                  </button>
                )}
              </div>
            </div>

            {loadingDetail ? (
              <div className="font-mono text-xs text-[#94A3B8]">
                Syncing database records...
              </div>
            ) : (
              <>
                {activeView === "overview" && (
                  <div className="space-y-8">
                    {/* Database Stats */}
                    {dashboard && (
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        <div className="border border-[#F1F5F9]/12 bg-[#101827] p-5">
                          <div className="font-mono text-2xl font-medium text-[#34D399]">
                            {dashboard.stats.approved_testimonies}
                          </div>
                          <div className="mt-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                            Approved Accounts ({dashboard.stats.pending_testimonies} pending)
                          </div>
                        </div>
                        <div className="border border-[#F1F5F9]/12 bg-[#101827] p-5">
                          <div className="font-mono text-2xl font-medium text-[#22D3EE]">
                            {dashboard.stats.approved_evidence}
                          </div>
                          <div className="mt-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                            Evidence Artifacts ({dashboard.stats.pending_evidence} pending)
                          </div>
                        </div>
                        <div className="border border-[#F1F5F9]/12 bg-[#101827] p-5">
                          <div className="font-mono text-2xl font-medium text-[#FB7185]">
                            {aiResults?.contradictions.length || 0}
                          </div>
                          <div className="mt-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                            Detected Contradictions
                          </div>
                        </div>
                        <div className="border border-[#F1F5F9]/12 bg-[#101827] p-5">
                          <div className="font-mono text-2xl font-medium text-[#F1F5F9]">
                            {dashboard.stats.interpretation_count}
                          </div>
                          <div className="mt-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                            Visitor Readings · {dashboard.stats.contributor_count} Contributors
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Recent Investigations */}
                      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-4 lg:col-span-6">
                        <div className="font-mono text-xs uppercase text-[#22D3EE]">
                          Recent Investigations
                        </div>
                        <div className="space-y-2">
                          {exhibitions.map((ex) => (
                            <button
                              key={ex.id}
                              type="button"
                              onClick={() => setSelectedId(ex.id)}
                              className={`cursor-pointer flex w-full items-center justify-between border p-3 text-left ${
                                ex.id === selectedSummary.id
                                  ? "border-[#22D3EE] bg-[#070B14]"
                                  : "border-[#F1F5F9]/10 bg-[#070B14]/60 hover:border-[#F1F5F9]/25"
                              }`}
                            >
                              <div>
                                <div className="text-sm font-medium text-[#F1F5F9]">
                                  {ex.title}
                                </div>
                                <div className="font-mono text-[10px] text-[#94A3B8]">
                                  {ex.witness_count} accounts · {ex.evidence_count} files
                                </div>
                              </div>
                              <span
                                className={`font-mono text-[10px] uppercase ${
                                  ex.status === "published"
                                    ? "text-[#34D399]"
                                    : "text-[#94A3B8]"
                                }`}
                              >
                                {ex.status}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Database Activity Log */}
                      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-4 lg:col-span-6">
                        <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
                          <Activity className="h-3.5 w-3.5" />
                          Recent Investigation Activity
                        </div>
                        {dashboard?.recent_activity.length ? (
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {dashboard.recent_activity.slice(0, 12).map((act) => (
                              <div
                                key={act.id}
                                className="flex items-center justify-between border border-[#F1F5F9]/8 bg-[#070B14] px-3 py-2 font-mono text-[11px]"
                              >
                                <span className="text-[#F1F5F9]">{act.action}</span>
                                <span className="text-[#94A3B8]">
                                  {new Date(act.created_at).toLocaleDateString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#94A3B8]">
                            No activity events logged yet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeView === "studio" && (
                  <InvestigationStudio
                    key={selectedSummary.id}
                    initialExhibitionId={selectedSummary.id}
                    initialExhibition={selectedSummary}
                    userSignedIn={Boolean(user)}
                    onCreatedOrUpdated={() => {
                      loadExhibitions();
                      loadSelectedDashboard(selectedSummary.id);
                    }}
                  />
                )}

                {activeView === "evidence" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-medium text-[#F1F5F9]">
                        Evidence Library ({evidence.length})
                      </h2>
                      <Link
                        href={`/contribute/${selectedSummary.id}`}
                        className="border border-[#22D3EE]/50 px-3 py-1.5 font-mono text-xs uppercase text-[#22D3EE]"
                      >
                        Upload New Evidence
                      </Link>
                    </div>
                    {evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="border border-[#F1F5F9]/12 bg-[#101827] p-5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <div className="font-mono text-[10px] uppercase text-[#22D3EE]">
                            {ev.evidence_type} · {ev.status}
                          </div>
                          <div className="mt-1 text-base font-medium text-[#F1F5F9]">
                            {ev.title}
                          </div>
                          <div className="font-mono text-xs text-[#94A3B8]">
                            {ev.original_filename} · {(ev.file_size_bytes / 1024).toFixed(1)} KB
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleInspectEvidence(ev)}
                            className="cursor-pointer border border-[#F1F5F9]/20 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-[#F1F5F9]"
                          >
                            Preview File
                          </button>
                          {selectedSummary.user_role === "curator" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReviewEvidence(ev.id, "approved")}
                                className="cursor-pointer inline-flex items-center gap-1 border border-[#34D399]/50 bg-[#34D399]/10 px-3 py-1.5 font-mono text-xs text-[#34D399]"
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewEvidence(ev.id, "rejected")}
                                className="cursor-pointer inline-flex items-center gap-1 border border-[#FB7185]/50 bg-[#FB7185]/10 px-3 py-1.5 font-mono text-xs text-[#FB7185]"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeView === "contributors" && (
                  <div className="space-y-8">
                    {selectedSummary.user_role === "curator" && (
                      <form
                        onSubmit={handleCreateInvite}
                        className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-4"
                      >
                        <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
                          <Link2 className="h-3.5 w-3.5" />
                          Invite Contributors
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <input
                            type="email"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            placeholder="Optional email address"
                            className="sm:col-span-6 border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 text-xs text-[#F1F5F9]"
                          />
                          <select
                            value={inviteRole}
                            onChange={(e) =>
                              setInviteRole(
                                e.target.value as "contributor" | "curator"
                              )
                            }
                            className="sm:col-span-3 border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 text-xs text-[#F1F5F9]"
                          >
                            <option value="contributor">Contributor</option>
                            <option value="curator">Co-Curator</option>
                          </select>
                          <button
                            type="submit"
                            className="cursor-pointer sm:col-span-3 bg-[#22D3EE] py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
                          >
                            Create Invite
                          </button>
                        </div>

                        {invitations.map((inv) => {
                          const url =
                            typeof window !== "undefined"
                              ? `${window.location.origin}/invite/${inv.token}`
                              : `/invite/${inv.token}`;
                          return (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between gap-2 border border-[#F1F5F9]/10 bg-[#070B14] px-3 py-2 font-mono text-xs"
                            >
                              <span className="truncate text-[#94A3B8]">{url}</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(url);
                                  setCopiedToken(inv.token);
                                  setTimeout(() => setCopiedToken(null), 1800);
                                }}
                                className="cursor-pointer shrink-0 text-[#22D3EE]"
                              >
                                {copiedToken === inv.token ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </form>
                    )}

                    {/* Pending / Submitted Testimonies */}
                    <div className="space-y-4">
                      <h2 className="font-display text-xl font-medium text-[#F1F5F9]">
                        Witness Accounts ({testimonies.length})
                      </h2>
                      {testimonies.map((t) => (
                        <div
                          key={t.id}
                          className="border border-[#F1F5F9]/12 bg-[#101827] p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                            <span className="text-[#22D3EE]">
                              {t.witness_name} · v{t.current_version}
                            </span>
                            <span className="uppercase text-[#94A3B8]">
                              {t.status}
                            </span>
                          </div>
                          <p className="text-sm text-[#94A3B8] whitespace-pre-wrap">
                            {t.content}
                          </p>
                          {selectedSummary.user_role === "curator" && (
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewTestimony(t.id, "approved")
                                }
                                className="cursor-pointer border border-[#34D399]/50 bg-[#34D399]/10 px-3 py-1 font-mono text-xs text-[#34D399]"
                              >
                                Approve
                              </button>
                              <input
                                type="text"
                                value={rejectReason[t.id] || ""}
                                onChange={(e) =>
                                  setRejectReason((prev) => ({
                                    ...prev,
                                    [t.id]: e.target.value,
                                  }))
                                }
                                placeholder="Rejection reason..."
                                className="border border-[#F1F5F9]/14 bg-[#070B14] px-2.5 py-1 text-xs text-[#F1F5F9]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewTestimony(t.id, "rejected")
                                }
                                className="cursor-pointer border border-[#FB7185]/50 bg-[#FB7185]/10 px-3 py-1 font-mono text-xs text-[#FB7185]"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeView === "ai" && (
                  <AIAnalysisPanel
                    exhibitionId={selectedSummary.id}
                    evidence={evidence}
                    onAfterReview={() => loadSelectedDashboard(selectedSummary.id)}
                  />
                )}

                {activeView === "graph" && (
                  <LiveContradictionGraph
                    claims={aiResults?.claims || []}
                    claimSources={aiResults?.claim_sources || []}
                    contradictions={aiResults?.contradictions || []}
                    testimonies={testimonies}
                    evidence={evidence}
                  />
                )}

                {activeView === "timeline" && (
                  <FragmentedTimelineViewer
                    timelineEvents={aiResults?.timeline_events || []}
                    testimonies={testimonies}
                    evidence={evidence}
                  />
                )}

                {activeView === "parallel" && (
                  <ParallelRealityViewer
                    parallelRealities={aiResults?.parallel_realities || []}
                    testimonies={testimonies}
                    evidence={evidence}
                    contradictions={aiResults?.contradictions || []}
                  />
                )}

                {activeView === "museum" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F1F5F9]/12 bg-[#101827] p-6">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                          Virtual Museum Output
                        </div>
                        <h2 className="mt-1 font-display text-xl font-medium text-[#F1F5F9]">
                          Interactive 3D Gallery Reconstruction
                        </h2>
                      </div>
                      <Link
                        href={`/museum/${selectedSummary.slug}`}
                        className="inline-flex items-center gap-2 bg-[#22D3EE] px-4 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
                      >
                        <Box className="h-4 w-4" />
                        Launch Fullscreen 3D Museum
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    {gallerySpots.length > 0 && (
                      <ExhibitionGallery3D
                        roomTitle={selectedSummary.title}
                        spots={gallerySpots}
                      />
                    )}
                  </div>
                )}

                {activeView === "assistant" && (
                  <MuseumAIGuide
                    exhibitionId={selectedSummary.id}
                    exhibitionTitle={selectedSummary.title}
                    testimonies={testimonies}
                    claims={aiResults?.claims || []}
                    hasAudio={evidence.some((e) => e.evidence_type === "audio")}
                    onJumpToCitation={() => setActiveView("evidence")}
                  />
                )}

                {activeView === "settings" && (
                  <form
                    onSubmit={handleSaveMetadata}
                    className="max-w-2xl border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-4"
                  >
                    <div className="font-mono text-xs uppercase text-[#22D3EE]">
                      Investigation Configuration
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                        Event Title
                      </label>
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 w-full border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 text-sm text-[#F1F5F9]"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                          Date
                        </label>
                        <input
                          type="text"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="mt-1 w-full border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 text-sm text-[#F1F5F9]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                          Location
                        </label>
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          className="mt-1 w-full border border-[#F1F5F9]/14 bg-[#070B14] px-3 py-2 text-sm text-[#F1F5F9]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                        Description
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 w-full border border-[#F1F5F9]/14 bg-[#070B14] p-3 text-sm text-[#F1F5F9]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={savingMeta}
                        className="cursor-pointer bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
                      >
                        {savingMeta ? "Saving..." : "Save Changes"}
                      </button>
                      <Link
                        href="/profile"
                        className="font-mono text-xs text-[#22D3EE] hover:underline"
                      >
                        Manage User Account Settings →
                      </Link>
                    </div>
                  </form>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Signed Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B14]/90 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl border border-[#22D3EE]/40 bg-[#101827] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-3">
              <span className="font-mono text-xs uppercase text-[#22D3EE]">
                {previewUrl.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                aria-label="Close preview"
                className="cursor-pointer border border-[#F1F5F9]/15 p-1 text-[#94A3B8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewUrl.mime.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl.url}
                alt={previewUrl.title}
                className="max-h-[65vh] w-full object-contain bg-[#070B14]"
              />
            ) : previewUrl.mime.startsWith("audio/") ? (
              <audio controls src={previewUrl.url} className="w-full" />
            ) : (
              <a
                href={previewUrl.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#22D3EE] underline"
              >
                Open File in New Tab <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-28 flex justify-center font-mono text-xs text-[#94A3B8]">
          Loading Workspace...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
