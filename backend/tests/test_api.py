import io
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import jwt
import pytest
from fastapi.testclient import TestClient

# Ensure tests run with deterministic JWT secret and without live external Supabase
TEST_JWT_SECRET = "test-super-secret-jwt-key-for-unit-tests-only-123456"
os.environ["SUPABASE_URL"] = "https://example.supabase.co"
os.environ["SUPABASE_ANON_KEY"] = "test-anon-key"
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "test-service-role-key"
os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
os.environ["MAX_UPLOAD_MB"] = "1"

from app.core.config import get_settings

get_settings.cache_clear()

from app.main import app  # noqa: E402
import app.middleware.auth as auth_mod  # noqa: E402
import app.routers.auth as auth_router  # noqa: E402
import app.routers.evidence as evidence_router  # noqa: E402
import app.routers.exhibitions as exhibitions_router  # noqa: E402
import app.routers.interpretations as interpretations_router  # noqa: E402
import app.routers.invitations as invitations_router  # noqa: E402
import app.routers.testimonies as testimonies_router  # noqa: E402
import app.routers.ai_future as ai_router  # noqa: E402


class _FakeResult:
    def __init__(self, data: Any) -> None:
        self.data = data


class _FakeQuery:
    def __init__(self, db: Dict[str, List[dict]], table_name: str) -> None:
        self.db = db
        self.table_name = table_name
        self._op = "select"
        self._filters: List[tuple[str, str, Any]] = []
        self._payload: Any = None
        self._limit: int | None = None
        self._single = False
        self._order_col: str | None = None
        self._order_desc = False

    def select(self, *_args: Any) -> "_FakeQuery":
        self._op = "select"
        return self

    def insert(self, payload: Any) -> "_FakeQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def upsert(self, payload: Any, **_kwargs: Any) -> "_FakeQuery":
        self._op = "upsert"
        self._payload = payload
        return self

    def update(self, payload: Any) -> "_FakeQuery":
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col: str, val: Any) -> "_FakeQuery":
        self._filters.append(("eq", col, val))
        return self

    def in_(self, col: str, vals: List[Any]) -> "_FakeQuery":
        self._filters.append(("in", col, set(vals)))
        return self

    def order(self, col: str, desc: bool = False) -> "_FakeQuery":
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, count: int) -> "_FakeQuery":
        self._limit = count
        return self

    def single(self) -> "_FakeQuery":
        self._single = True
        return self

    def _matches(self, row: dict) -> bool:
        for op, col, val in self._filters:
            if op == "eq" and row.get(col) != val:
                return False
            if op == "in" and row.get(col) not in val:
                return False
        return True

    def execute(self) -> _FakeResult:
        rows = self.db.setdefault(self.table_name, [])
        now = datetime.now(timezone.utc).isoformat()

        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            inserted = []
            for item in items:
                record = {
                    "id": item.get("id") or str(uuid.uuid4()),
                    "created_at": item.get("created_at") or now,
                    "updated_at": item.get("updated_at") or now,
                    "joined_at": item.get("joined_at") or now,
                    "use_count": item.get("use_count", 0),
                    "divergence_score": item.get("divergence_score", 0),
                    "is_demo": item.get("is_demo", False),
                    "display_order": item.get("display_order", 0),
                    "metadata": item.get("metadata", {}),
                    **item,
                }
                rows.append(record)
                inserted.append(record)
            return _FakeResult(inserted)

        if self._op == "upsert":
            record = {
                "id": self._payload.get("id") or str(uuid.uuid4()),
                "joined_at": now,
                "created_at": now,
                "updated_at": now,
                **self._payload,
            }
            if self.table_name == "exhibition_members":
                rows[:] = [
                    r
                    for r in rows
                    if not (
                        r.get("exhibition_id") == record.get("exhibition_id")
                        and r.get("user_id") == record.get("user_id")
                    )
                ]
            rows.append(record)
            return _FakeResult([record])

        if self._op == "update":
            updated = []
            for r in rows:
                if self._matches(r):
                    r.update(self._payload)
                    r["updated_at"] = now
                    updated.append(r)
            return _FakeResult(updated)

        matched = [dict(r) for r in rows if self._matches(r)]
        if self._order_col:
            matched.sort(
                key=lambda x: str(x.get(self._order_col) or ""),
                reverse=self._order_desc,
            )
        if self._limit is not None:
            matched = matched[: self._limit]
        if self._single:
            return _FakeResult(matched[0] if matched else None)
        return _FakeResult(matched)


class _FakeStorageBucket:
    def __init__(self, bucket_name: str, files: Dict[str, bytes]) -> None:
        self.bucket_name = bucket_name
        self.files = files

    def upload(self, path: str, file: bytes, **_kwargs: Any) -> dict:
        self.files[f"{self.bucket_name}/{path}"] = file
        return {"path": path}

    def get_public_url(self, path: str) -> str:
        return f"https://example.supabase.co/storage/v1/object/public/{self.bucket_name}/{path}"

    def create_signed_url(self, path: str, expires_in: int) -> dict:
        return {
            "signedURL": f"https://example.supabase.co/storage/v1/object/sign/{self.bucket_name}/{path}?token=demo&ttl={expires_in}"
        }


class _FakeStorage:
    def __init__(self) -> None:
        self.files: Dict[str, bytes] = {}

    def from_(self, bucket_name: str) -> _FakeStorageBucket:
        return _FakeStorageBucket(bucket_name, self.files)


class FakeSupabaseAdmin:
    def __init__(self) -> None:
        self.db: Dict[str, List[dict]] = {
            "profiles": [],
            "exhibitions": [],
            "exhibition_members": [],
            "invitations": [],
            "testimonies": [],
            "testimony_versions": [],
            "evidence": [],
            "claims": [],
            "contradictions": [],
            "timeline_events": [],
            "visitor_interpretations": [],
            "activity_logs": [],
        }
        self.storage = _FakeStorage()

    def table(self, name: str) -> _FakeQuery:
        return _FakeQuery(self.db, name)


def make_token(user_id: str, email: str, name: str) -> str:
    return jwt.encode(
        {
            "sub": user_id,
            "email": email,
            "aud": "authenticated",
            "exp": datetime.now(timezone.utc) + timedelta(hours=2),
            "user_metadata": {"full_name": name, "display_name": name},
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


@pytest.fixture()
def fake_supabase(monkeypatch: pytest.MonkeyPatch) -> FakeSupabaseAdmin:
    fake = FakeSupabaseAdmin()
    for mod in (
        auth_mod,
        auth_router,
        exhibitions_router,
        invitations_router,
        testimonies_router,
        evidence_router,
        interpretations_router,
        ai_router,
    ):
        if hasattr(mod, "get_supabase_admin"):
            monkeypatch.setattr(mod, "get_supabase_admin", lambda: fake)
    return fake


def test_health_and_swagger_docs(fake_supabase: FakeSupabaseAdmin) -> None:
    client = TestClient(app)
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    docs = client.get("/docs")
    assert docs.status_code == 200


def test_auth_required_and_full_curator_contributor_visitor_flow(
    fake_supabase: FakeSupabaseAdmin,
) -> None:
    client = TestClient(app)

    curator_id = str(uuid.uuid4())
    contributor_id = str(uuid.uuid4())
    outsider_id = str(uuid.uuid4())

    curator_headers = {
        "Authorization": f"Bearer {make_token(curator_id, 'curator@museum.org', 'Elena Curator')}"
    }
    contributor_headers = {
        "Authorization": f"Bearer {make_token(contributor_id, 'witness@museum.org', 'Jonas Witness')}"
    }
    outsider_headers = {
        "Authorization": f"Bearer {make_token(outsider_id, 'other@museum.org', 'Other User')}"
    }

    # Unauthenticated creation fails
    unauth = client.post(
        "/api/v1/exhibitions",
        json={"title": "Midnight Signal", "description": "Two bells rang at midnight across the harbor."},
    )
    assert unauth.status_code == 401

    # Curator creates a draft exhibition
    create_res = client.post(
        "/api/v1/exhibitions",
        headers=curator_headers,
        json={
            "title": "Midnight Signal",
            "subtitle": "Harbor foghorn contradiction",
            "description": "Witnesses disagree on whether the harbor bell sounded once or three times.",
            "location": "North Pier",
            "event_date": "12 DEC 2024",
            "category": "Maritime",
            "status": "draft",
        },
    )
    assert create_res.status_code == 201
    exhibition = create_res.json()
    ex_id = exhibition["id"]
    assert exhibition["status"] == "draft"

    # Draft exhibition is private from anonymous visitors & outsiders
    assert client.get(f"/api/v1/exhibitions/{ex_id}").status_code == 403
    assert client.get(f"/api/v1/exhibitions/{ex_id}", headers=outsider_headers).status_code == 403

    # Curator generates invitation link
    inv_res = client.post(
        f"/api/v1/exhibitions/{ex_id}/invitations",
        headers=curator_headers,
        json={"role": "contributor", "expires_in_days": 7, "max_uses": 3},
    )
    assert inv_res.status_code == 201
    token = inv_res.json()["token"]

    # Contributor previews & accepts invitation
    preview_res = client.get(f"/api/v1/invitations/{token}")
    assert preview_res.status_code == 200
    assert preview_res.json()["exhibition_title"] == "Midnight Signal"

    accept_res = client.post(
        f"/api/v1/invitations/{token}/accept", headers=contributor_headers
    )
    assert accept_res.status_code == 200
    assert accept_res.json()["role"] == "contributor"

    # Contributor submits testimony (v1) and edits it (v2)
    t_res = client.post(
        f"/api/v1/exhibitions/{ex_id}/testimonies",
        headers=contributor_headers,
        json={
            "witness_name": "Jonas Witness",
            "witness_role": "Harbor Watch",
            "content": "I counted two distinct low bells before the mist cleared off Pier 4.",
        },
    )
    assert t_res.status_code == 201
    t_id = t_res.json()["id"]
    assert t_res.json()["status"] == "pending"
    assert t_res.json()["current_version"] == 1

    edit_res = client.patch(
        f"/api/v1/testimonies/{t_id}",
        headers=contributor_headers,
        json={
            "content": "I counted three distinct low bells before the mist cleared off Pier 4.",
            "change_note": "Corrected bell count after checking pocket watch",
        },
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["current_version"] == 2

    versions_res = client.get(
        f"/api/v1/testimonies/{t_id}/versions", headers=contributor_headers
    )
    assert versions_res.status_code == 200
    assert len(versions_res.json()) == 2

    # Contributor cannot review own testimony or publish exhibition
    assert (
        client.post(
            f"/api/v1/testimonies/{t_id}/review",
            headers=contributor_headers,
            json={"decision": "approved"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/exhibitions/{ex_id}",
            headers=contributor_headers,
            json={"status": "published"},
        ).status_code
        == 403
    )

    # Evidence upload validation: reject unsupported MIME and oversized file
    bad_mime = client.post(
        f"/api/v1/exhibitions/{ex_id}/evidence",
        headers=contributor_headers,
        data={"title": "Bad Script"},
        files={"file": ("malware.exe", io.BytesIO(b"MZ..."), "application/x-msdownload")},
    )
    assert bad_mime.status_code == 415

    oversize = client.post(
        f"/api/v1/exhibitions/{ex_id}/evidence",
        headers=contributor_headers,
        data={"title": "Huge Image"},
        files={"file": ("huge.jpg", io.BytesIO(b"a" * (1024 * 1024 + 50)), "image/jpeg")},
    )
    assert oversize.status_code == 413

    # Valid evidence upload
    ev_res = client.post(
        f"/api/v1/exhibitions/{ex_id}/evidence",
        headers=contributor_headers,
        data={"title": "Pier 4 Snapshot", "description": "Taken right after midnight"},
        files={"file": ("pier4.jpg", io.BytesIO(b"valid-jpeg-bytes"), "image/jpeg")},
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["id"]
    assert ev_res.json()["status"] == "pending"
    assert len(ev_res.json()["checksum_sha256"]) == 64

    # Signed URL blocked for anonymous visitor while pending, allowed for curator
    assert client.get(f"/api/v1/evidence/{ev_id}/url").status_code == 403
    assert (
        client.get(f"/api/v1/evidence/{ev_id}/url", headers=curator_headers).status_code
        == 200
    )

    # Curator approves testimony & evidence, then publishes exhibition
    assert (
        client.post(
            f"/api/v1/testimonies/{t_id}/review",
            headers=curator_headers,
            json={"decision": "approved"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/evidence/{ev_id}/review",
            headers=curator_headers,
            json={"decision": "approved"},
        ).status_code
        == 200
    )
    pub_res = client.patch(
        f"/api/v1/exhibitions/{ex_id}",
        headers=curator_headers,
        json={"status": "published"},
    )
    assert pub_res.status_code == 200
    assert pub_res.json()["status"] == "published"

    # Now visitor can view exhibition, signed URL, and submit interpretation
    assert client.get(f"/api/v1/exhibitions/{ex_id}").status_code == 200
    assert client.get(f"/api/v1/evidence/{ev_id}/url").status_code == 200

    interp_res = client.post(
        f"/api/v1/exhibitions/{ex_id}/interpretations",
        json={
            "interpretation_label": "Echo across harbor wall",
            "rationale": "Pier reflection created an extra perceived bell ring.",
        },
    )
    assert interp_res.status_code == 201

    summary_res = client.get(f"/api/v1/exhibitions/{ex_id}/interpretations")
    assert summary_res.status_code == 200
    assert summary_res.json()["total_responses"] == 1
    assert summary_res.json()["buckets"][0]["share_percent"] == 100

    # Curator dashboard reflects stats & activity logs
    dash = client.get(f"/api/v1/exhibitions/{ex_id}/dashboard", headers=curator_headers)
    assert dash.status_code == 200
    assert dash.json()["stats"]["approved_testimonies"] == 1
    assert dash.json()["stats"]["approved_evidence"] == 1
    assert dash.json()["stats"]["interpretation_count"] == 1
    assert len(dash.json()["recent_activity"]) >= 4

    # Cover upload + unpublish + Phase 3 AI stub readiness
    cover_res = client.post(
        f"/api/v1/exhibitions/{ex_id}/cover",
        headers=curator_headers,
        files={"file": ("cover.png", io.BytesIO(b"png-bytes"), "image/png")},
    )
    assert cover_res.status_code == 200
    assert "exhibition-covers" in cover_res.json()["cover_image_url"]

    unpub = client.patch(
        f"/api/v1/exhibitions/{ex_id}",
        headers=curator_headers,
        json={"status": "draft"},
    )
    assert unpub.status_code == 200
    assert unpub.json()["status"] == "draft"
    assert client.get(f"/api/v1/exhibitions/{ex_id}").status_code == 403

    caps = client.get(f"/api/v1/ai/{ex_id}/capabilities")
    assert caps.status_code == 200
    assert len(caps.json()["capabilities"]) == 7

    p_status = client.get("/api/v1/ai/provider-status")
    assert p_status.status_code == 200
    assert "provider" in p_status.json()


def test_phase4_visitor_interpretations_with_refs_and_version_gating(
    monkeypatch: pytest.MonkeyPatch,
):
    from app.routers.interpretations import _decode_rationale, _encode_rationale

    encoded = _encode_rationale(
        "Stage crew testimony matches ticket stub",
        ["claim-1", "claim-2"],
        ["ev-9"],
    )
    text, claim_ids, ev_ids = _decode_rationale(encoded)
    assert text == "Stage crew testimony matches ticket stub"
    assert claim_ids == ["claim-1", "claim-2"]
    assert ev_ids == ["ev-9"]

    fake_db: Dict[str, List[dict]] = {
        "exhibitions": [
            {
                "id": "ex-p4",
                "slug": "phase4-room",
                "title": "Phase 4 Room",
                "status": "published",
            }
        ],
        "exhibition_members": [],
        "testimonies": [
            {
                "id": "t-p4",
                "exhibition_id": "ex-p4",
                "author_id": "author-1",
                "status": "approved",
            }
        ],
        "testimony_versions": [
            {
                "id": "v1",
                "testimony_id": "t-p4",
                "version_number": 1,
                "content": "Initial recall before hallway lights failed.",
                "summary": "Initial",
                "edited_by": "author-1",
                "change_note": "v1",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "v2",
                "testimony_id": "t-p4",
                "version_number": 2,
                "content": "Updated recall after lights went out completely.",
                "summary": "Updated",
                "edited_by": "author-1",
                "change_note": "v2",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ],
        "memory_evolution_reports": [],
        "visitor_interpretations": [],
    }
    fake_admin = FakeSupabaseAdmin()
    fake_admin.db.update(fake_db)
    for mod in (
        auth_mod,
        testimonies_router,
        interpretations_router,
        exhibitions_router,
    ):
        monkeypatch.setattr(mod, "get_supabase_admin", lambda: fake_admin)

    client = TestClient(app)

    # Visitor interpretation preserves claim + evidence selections
    res_post = client.post(
        "/api/v1/exhibitions/ex-p4/interpretations",
        json={
            "interpretation_label": "Blackout before encore",
            "rationale": "Consistent with acoustic delay.",
            "selected_claim_ids": ["claim-1"],
            "selected_evidence_ids": ["ev-1", "ev-2"],
        },
    )
    assert res_post.status_code == 201
    body = res_post.json()
    assert body["rationale"] == "Consistent with acoustic delay."
    assert body["selected_claim_ids"] == ["claim-1"]
    assert body["selected_evidence_ids"] == ["ev-1", "ev-2"]

    res_list = client.get("/api/v1/exhibitions/ex-p4/interpretations")
    assert res_list.status_code == 200
    assert res_list.json()["recent"][0]["selected_claim_ids"] == ["claim-1"]
    assert res_list.json()["recent"][0]["selected_evidence_ids"] == ["ev-1", "ev-2"]

    # Visitor blocked from version history without approved memory_evolution_reports
    res_denied = client.get("/api/v1/testimonies/t-p4/versions")
    assert res_denied.status_code == 403

    # Once curator approves evolution report on published exhibition, visitor can read versions
    fake_db["memory_evolution_reports"].append(
        {
            "id": "evo-1",
            "exhibition_id": "ex-p4",
            "testimony_id": "t-p4",
            "review_status": "approved",
        }
    )
    res_allowed = client.get("/api/v1/testimonies/t-p4/versions")
    assert res_allowed.status_code == 200
    assert len(res_allowed.json()) == 2


def test_production_cors_preflight_allows_vercel_origin(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000")
    get_settings.cache_clear()
    try:
        from app.main import create_app

        prod_client = TestClient(create_app())
        pre = prod_client.options(
            "/api/v1/ai/demo-analyze",
            headers={
                "Origin": "https://the-unreliable-museum.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert pre.status_code == 200
        assert (
            pre.headers.get("access-control-allow-origin")
            == "https://the-unreliable-museum.vercel.app"
        )
    finally:
        get_settings.cache_clear()


