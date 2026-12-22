import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code = "api_error", status = 400, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface ApiProfile {
  id: string;
  email: string;
  full_name: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  default_role: "curator" | "contributor" | "visitor";
}

export interface ApiExhibitionSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  curatorial_note: string | null;
  event_date: string | null;
  location: string | null;
  category: string;
  cover_image_url: string | null;
  status: "draft" | "published" | "archived";
  is_demo: boolean;
  divergence_score: number;
  created_by: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  user_role: "curator" | "contributor" | "visitor" | null;
  witness_count: number;
  evidence_count: number;
  pending_count: number;
}

export interface ApiTestimony {
  id: string;
  exhibition_id: string;
  author_id: string;
  witness_name: string;
  witness_role: string | null;
  perspective_label: string | null;
  summary: string | null;
  content: string;
  source_ref: string | null;
  reliability_note: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface ApiTestimonyVersion {
  id: string;
  testimony_id: string;
  version_number: number;
  content: string;
  summary: string | null;
  edited_by: string | null;
  change_note: string | null;
  created_at: string;
}

export interface ApiEvidence {
  id: string;
  exhibition_id: string;
  testimony_id: string | null;
  uploaded_by: string;
  title: string;
  description: string | null;
  evidence_type: "photograph" | "pdf" | "document" | "audio" | "transcript";
  storage_bucket: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  original_filename: string;
  checksum_sha256: string | null;
  metadata: Record<string, unknown>;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ApiInvitation {
  id: string;
  exhibition_id: string;
  token: string;
  email: string | null;
  role: "curator" | "contributor";
  max_uses: number;
  use_count: number;
  expires_at: string;
  created_at: string;
}

export interface ApiInvitationPreview {
  token: string;
  role: "curator" | "contributor";
  expires_at: string;
  expired: boolean;
  exhausted: boolean;
  exhibition_id: string;
  exhibition_slug: string;
  exhibition_title: string;
  exhibition_subtitle: string | null;
  exhibition_location: string | null;
  exhibition_date: string | null;
}

export interface ApiDashboardResponse {
  exhibition: ApiExhibitionSummary;
  stats: {
    total_testimonies: number;
    approved_testimonies: number;
    pending_testimonies: number;
    total_evidence: number;
    approved_evidence: number;
    pending_evidence: number;
    contributor_count: number;
    interpretation_count: number;
  };
  members: {
    id: string;
    exhibition_id: string;
    user_id: string;
    role: "curator" | "contributor" | "visitor";
    joined_at: string;
    display_name: string | null;
    email: string | null;
  }[];
  recent_activity: {
    id: string;
    exhibition_id: string;
    actor_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    details: Record<string, unknown>;
    created_at: string;
  }[];
}

export interface ApiExhibitionDetailResponse {
  exhibition: ApiExhibitionSummary;
  testimonies: ApiTestimony[];
  evidence: ApiEvidence[];
  claims: unknown[];
  contradictions: unknown[];
  timeline_events: unknown[];
}

export interface ApiInterpretationsSummary {
  total_responses: number;
  note: string;
  buckets: { label: string; count: number; share_percent: number }[];
  recent: {
    id: string;
    exhibition_id: string;
    interpretation_label: string;
    rationale: string | null;
    selected_claim_ids?: string[];
    selected_evidence_ids?: string[];
    created_at: string;
  }[];
}

export interface ApiAIProviderStatus {
  provider: "gemini" | "openai";
  model: string;
  embedding_model: string;
  configured: boolean;
  available: boolean;
  message: string;
  image_generation_enabled: boolean;
}

export interface ApiAIJob {
  id: string;
  exhibition_id: string;
  analysis_version: number;
  source_fingerprint: string;
  provider: string;
  model_name: string;
  status: "queued" | "running" | "completed" | "failed" | "invalidated";
  progress_percent: number;
  current_stage: string;
  stages_completed: string[];
  error_message: string | null;
  token_usage: Record<string, number>;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface ApiClaim {
  id: string;
  exhibition_id: string;
  claim_text: string;
  status: "agreed" | "disputed" | "unknown";
  confidence: number | null;
  topic: string | null;
  ai_model: string | null;
  entities: {
    people?: string[];
    locations?: string[];
    objects?: string[];
    estimated_time?: string | null;
  };
  missing_info: string | null;
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiClaimSource {
  id: string;
  claim_id: string;
  testimony_id: string | null;
  evidence_id: string | null;
  excerpt: string;
  stance: "supports" | "contradicts" | "uncertain";
  timestamp_offset_sec: number | null;
  page_number: number | null;
}

export interface ApiContradiction {
  id: string;
  exhibition_id: string;
  claim_a_id: string;
  claim_b_id: string;
  relationship_class:
    | "agreement"
    | "contradiction"
    | "partial_agreement"
    | "unrelated"
    | "insufficient_evidence";
  contradiction_type: "direct" | "temporal" | "spatial" | "omission";
  explanation: string;
  severity: number;
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiTimelineEvent {
  id: string;
  exhibition_id: string;
  event_time_label: string;
  sort_order: number;
  title: string;
  description: string | null;
  status: "agreed" | "disputed" | "unknown";
  branch_group: string | null;
  witness_perspective: string | null;
  is_missing_period: boolean;
  source_refs: { source_id: string; excerpts?: string[] }[];
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiAudioTranscript {
  id: string;
  evidence_id: string;
  exhibition_id: string;
  provider: string;
  model_name: string;
  full_text: string;
  language: string | null;
  segments: {
    start_sec: number;
    end_sec: number;
    text: string;
    speaker?: string | null;
    linked_claim_ids?: string[];
  }[];
  key_details: string[];
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiEvidenceObservation {
  id: string;
  evidence_id: string;
  exhibition_id: string;
  provider: string;
  model_name: string;
  visible_observations: string[];
  extracted_text: string | null;
  detected_dates: string[];
  detected_locations: string[];
  ai_interpretations: string[];
  linked_claim_ids: string[];
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiGeneratedNarrative {
  id: string;
  exhibition_id: string;
  narrative_type: "parallel_reality" | "ai_curator_pack" | "gallery_3d_manifest";
  testimony_id: string | null;
  perspective_label: string | null;
  title: string;
  content: Record<string, unknown>;
  image_url: string | null;
  is_ai_reconstruction: boolean;
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiMemoryEvolutionReport {
  id: string;
  exhibition_id: string;
  testimony_id: string;
  from_version: number;
  to_version: number;
  added_details: string[];
  removed_details: string[];
  modified_statements: string[];
  changed_timestamps: string[];
  emerging_contradictions: string[];
  consistent_recollections: string[];
  summary: string | null;
  review_status: "pending" | "approved" | "rejected";
}

export interface ApiAIResultsResponse {
  exhibition_id: string;
  latest_analysis_version: number;
  analysis_invalidated: boolean;
  claims: ApiClaim[];
  claim_sources: ApiClaimSource[];
  contradictions: ApiContradiction[];
  timeline_events: ApiTimelineEvent[];
  parallel_realities: ApiGeneratedNarrative[];
  curator_pack: ApiGeneratedNarrative | null;
  gallery_3d_manifest: ApiGeneratedNarrative | null;
  audio_transcripts: ApiAudioTranscript[];
  evidence_observations: ApiEvidenceObservation[];
  memory_evolution: ApiMemoryEvolutionReport[];
}

export interface ApiAIAskResponse {
  sufficient_evidence: boolean;
  answer: string;
  uncertainty_note: string | null;
  citations: {
    source_kind: "testimony" | "evidence" | "audio_transcript" | "claim";
    source_id: string;
    title: string;
    snippet: string;
    similarity: number;
  }[];
  provider: string;
  model: string;
}

export interface ApiDemoAnalyzeResponse {
  mode: "live_ai" | "precomputed_demo";
  provider: string;
  model: string;
  claims: {
    witness_name: string;
    statement_id: string;
    claim: string;
    status: "agreement" | "contradiction" | "uncertain";
  }[];
  agreements: string[];
  contradictions: {
    topic: string;
    witness_a: string;
    witness_b: string;
    explanation: string;
    severity: "high" | "medium" | "low";
  }[];
  supporting_evidence: string[];
  reconstructed_timeline: {
    time_label: string;
    event: string;
    status: "agreed" | "disputed" | "unknown";
    sources: string[];
  }[];
  alternative_explanations: {
    title: string;
    rationale: string;
    uncertainty: string;
  }[];
}

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function isLocalBackend(): boolean {
  return (
    API_BASE_URL.includes("localhost") || API_BASE_URL.includes("127.0.0.1")
  );
}

function buildNetworkErrorMessage(timedOut: boolean): string {
  if (isLocalBackend()) {
    return timedOut
      ? `Local museum backend (${API_BASE_URL}) timed out while processing the request.`
      : `Could not reach the local museum backend (${API_BASE_URL}). Ensure FastAPI is running on port 8000.`;
  }
  return timedOut
    ? `Museum API request timed out (${API_BASE_URL}). Render free-tier instances can take ~30–45 seconds to wake from sleep—please retry.`
    : `Unable to reach the museum API service (${API_BASE_URL}). If the backend was waking from sleep or blocked by CORS, wait a few seconds and retry.`;
}

function isRetryableColdStartStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & {
    auth?: boolean;
    timeoutMs?: number;
    retryOnColdStart?: boolean;
  } = {}
): Promise<T> {
  const {
    auth = true,
    timeoutMs = 55000,
    retryOnColdStart = (options.method || "GET").toUpperCase() === "GET",
    ...fetchOptions
  } = options;

  const headers = new Headers(fetchOptions.headers);
  if (!(fetchOptions.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = await getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const url = `${API_BASE_URL}/api/v1${path}`;
  const maxAttempts = retryOnColdStart ? 2 : 1;
  let response: Response | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await fetchWithTimeout(
        url,
        { ...fetchOptions, headers },
        timeoutMs
      );
      if (attempt < maxAttempts && isRetryableColdStartStatus(response.status)) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    } catch (err) {
      const timedOut =
        err instanceof DOMException && err.name === "AbortError";
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw new ApiClientError(
        buildNetworkErrorMessage(timedOut),
        timedOut ? "timeout_error" : "network_error",
        503
      );
    }
  }

  if (!response) {
    throw new ApiClientError(buildNetworkErrorMessage(false), "network_error", 503);
  }

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }
  }

  if (!response.ok) {
    const errObj = (parsed.error as Record<string, unknown>) || {};
    throw new ApiClientError(
      (errObj.message as string) || `Request failed (${response.status})`,
      (errObj.code as string) || "request_failed",
      response.status,
      errObj.details
    );
  }

  return parsed as T;
}

export function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<T> {
  return new Promise(async (resolve, reject) => {
    const token = await getAccessToken();
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/v1${path}`);
    xhr.timeout = 90000;
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        parsed = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed as T);
      } else {
        const errObj = (parsed.error as Record<string, unknown>) || {};
        reject(
          new ApiClientError(
            (errObj.message as string) || `Upload failed (${xhr.status})`,
            (errObj.code as string) || "upload_failed",
            xhr.status,
            errObj.details
          )
        );
      }
    };

    xhr.ontimeout = () => {
      reject(
        new ApiClientError(
          buildNetworkErrorMessage(true),
          "timeout_error",
          504
        )
      );
    };

    xhr.onerror = () => {
      reject(
        new ApiClientError(
          buildNetworkErrorMessage(false),
          "network_error",
          503
        )
      );
    };

    xhr.send(formData);
  });
}

export const museumApi = {
  getMe: () => apiRequest<ApiProfile>("/auth/me"),
  updateMe: (body: { full_name?: string; display_name?: string; bio?: string }) =>
    apiRequest<ApiProfile>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  listPublishedExhibitions: (params?: { search?: string; category?: string; sort?: "recent" | "divergence" }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.category && params.category !== "All") qs.set("category", params.category);
    if (params?.sort) qs.set("sort", params.sort);
    const query = qs.toString();
    return apiRequest<ApiExhibitionSummary[]>(
      `/exhibitions${query ? `?${query}` : ""}`,
      { auth: false }
    );
  },

  listMyExhibitions: () => apiRequest<ApiExhibitionSummary[]>("/exhibitions/mine"),

  createExhibition: (body: {
    title: string;
    subtitle?: string;
    description: string;
    curatorial_note?: string;
    event_date?: string;
    location?: string;
    category: string;
    status: "draft" | "published";
  }) =>
    apiRequest<ApiExhibitionSummary>("/exhibitions", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateExhibition: (
    exhibitionId: string,
    body: Partial<{
      title: string;
      subtitle: string;
      description: string;
      curatorial_note: string;
      event_date: string;
      location: string;
      category: string;
      status: "draft" | "published" | "archived";
    }>
  ) =>
    apiRequest<ApiExhibitionSummary>(`/exhibitions/${exhibitionId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  uploadCover: (exhibitionId: string, file: File, onProgress?: (p: number) => void) => {
    const fd = new FormData();
    fd.append("file", file);
    return uploadWithProgress<ApiExhibitionSummary>(
      `/exhibitions/${exhibitionId}/cover`,
      fd,
      onProgress
    );
  },

  getExhibitionDetail: (slugOrId: string) =>
    apiRequest<ApiExhibitionDetailResponse>(`/exhibitions/${slugOrId}`),

  getDashboard: (exhibitionId: string) =>
    apiRequest<ApiDashboardResponse>(`/exhibitions/${exhibitionId}/dashboard`),

  createInvitation: (
    exhibitionId: string,
    body: { email?: string; role: "curator" | "contributor"; expires_in_days?: number; max_uses?: number }
  ) =>
    apiRequest<ApiInvitation>(`/exhibitions/${exhibitionId}/invitations`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listInvitations: (exhibitionId: string) =>
    apiRequest<ApiInvitation[]>(`/exhibitions/${exhibitionId}/invitations`),

  previewInvitation: (token: string) =>
    apiRequest<ApiInvitationPreview>(`/invitations/${token}`, { auth: false }),

  acceptInvitation: (token: string) =>
    apiRequest<{ accepted: boolean; exhibition_id: string; role: string }>(
      `/invitations/${token}/accept`,
      { method: "POST" }
    ),

  listMyTestimonies: (exhibitionId: string) =>
    apiRequest<ApiTestimony[]>(`/exhibitions/${exhibitionId}/testimonies/mine`),

  submitTestimony: (
    exhibitionId: string,
    body: {
      witness_name: string;
      witness_role?: string;
      perspective_label?: string;
      summary?: string;
      content: string;
      reliability_note?: string;
    }
  ) =>
    apiRequest<ApiTestimony>(`/exhibitions/${exhibitionId}/testimonies`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateTestimony: (
    testimonyId: string,
    body: {
      witness_name?: string;
      witness_role?: string;
      summary?: string;
      content?: string;
      change_note?: string;
    }
  ) =>
    apiRequest<ApiTestimony>(`/testimonies/${testimonyId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  getTestimonyVersions: (testimonyId: string) =>
    apiRequest<ApiTestimonyVersion[]>(`/testimonies/${testimonyId}/versions`),

  reviewTestimony: (
    testimonyId: string,
    body: { decision: "approved" | "rejected" | "pending"; rejection_reason?: string }
  ) =>
    apiRequest<ApiTestimony>(`/testimonies/${testimonyId}/review`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listMyEvidence: (exhibitionId: string) =>
    apiRequest<ApiEvidence[]>(`/exhibitions/${exhibitionId}/evidence/mine`),

  uploadEvidence: (
    exhibitionId: string,
    formData: FormData,
    onProgress?: (p: number) => void
  ) =>
    uploadWithProgress<ApiEvidence>(
      `/exhibitions/${exhibitionId}/evidence`,
      formData,
      onProgress
    ),

  getEvidenceSignedUrl: (evidenceId: string) =>
    apiRequest<{ evidence_id: string; signed_url: string; expires_in_seconds: number }>(
      `/evidence/${evidenceId}/url`
    ),

  reviewEvidence: (
    evidenceId: string,
    body: { decision: "approved" | "rejected" | "pending"; rejection_reason?: string; display_order?: number }
  ) =>
    apiRequest<ApiEvidence>(`/evidence/${evidenceId}/review`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listInterpretations: (exhibitionId: string) =>
    apiRequest<ApiInterpretationsSummary>(
      `/exhibitions/${exhibitionId}/interpretations`,
      { auth: false }
    ),

  submitInterpretation: (
    exhibitionId: string,
    body: {
      interpretation_label: string;
      rationale?: string;
      session_fingerprint?: string;
      selected_claim_ids?: string[];
      selected_evidence_ids?: string[];
    }
  ) =>
    apiRequest(`/exhibitions/${exhibitionId}/interpretations`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Phase 3 Generative AI endpoints
  getAIProviderStatus: (verifyRemote = false) =>
    apiRequest<ApiAIProviderStatus>(
      `/ai/provider-status?verify_remote=${verifyRemote}`,
      { auth: false }
    ),

  startAIAnalysis: (
    exhibitionId: string,
    body: { force?: boolean; include_images?: boolean } = {}
  ) =>
    apiRequest<ApiAIJob>(`/ai/${exhibitionId}/analyze`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listAIJobs: (exhibitionId: string) =>
    apiRequest<ApiAIJob[]>(`/ai/${exhibitionId}/jobs`),

  getAIJob: (jobId: string) => apiRequest<ApiAIJob>(`/ai/jobs/${jobId}`),

  inspectEvidenceAI: (exhibitionId: string, evidenceId: string) =>
    apiRequest<{ kind: string; record: unknown }>(
      `/ai/${exhibitionId}/evidence/${evidenceId}/inspect`,
      { method: "POST" }
    ),

  runMemoryEvolution: (exhibitionId: string, testimonyId?: string) =>
    apiRequest<{ reports: ApiMemoryEvolutionReport[]; count: number }>(
      `/ai/${exhibitionId}/memory-evolution`,
      {
        method: "POST",
        body: JSON.stringify({ testimony_id: testimonyId ?? null }),
      }
    ),

  askExhibition: (exhibitionId: string, question: string, topK = 6) =>
    apiRequest<ApiAIAskResponse>(`/ai/${exhibitionId}/ask`, {
      method: "POST",
      timeoutMs: 60000,
      retryOnColdStart: true,
      body: JSON.stringify({ question, top_k: topK }),
    }),

  getAIResults: (exhibitionId: string) =>
    apiRequest<ApiAIResultsResponse>(`/ai/${exhibitionId}/results`),

  reviewAIOutputs: (
    exhibitionId: string,
    body: {
      decision: "approved" | "rejected" | "pending";
      target_type:
        | "all"
        | "claim"
        | "contradiction"
        | "timeline_event"
        | "narrative"
        | "audio_transcript"
        | "evidence_observation"
        | "memory_evolution";
      target_id?: string;
    }
  ) =>
    apiRequest<{ updated: boolean; decision: string; target_type: string }>(
      `/ai/${exhibitionId}/review`,
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    ),

  warmUpBackend: (): void => {
    fetch(`${API_BASE_URL}/api/v1/health`, { method: "GET" }).catch(() => {});
  },

  demoAnalyzeStatements: (body: {
    event_title: string;
    statements: {
      id: string;
      witness_name: string;
      role: string;
      statement: string;
    }[];
  }) =>
    apiRequest<ApiDemoAnalyzeResponse>("/ai/demo-analyze", {
      method: "POST",
      auth: false,
      timeoutMs: 65000,
      retryOnColdStart: true,
      body: JSON.stringify(body),
    }),
};
