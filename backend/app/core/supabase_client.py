from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

from app.core.config import get_settings
from app.core.errors import ServiceNotConfiguredError


@lru_cache
def _cached_admin_client(url: str, service_key: str) -> Client:
    return create_client(url, service_key)


def get_supabase_admin() -> Client:
    """Return server-side Supabase client with service role privileges.

    Strictly server-only; never expose service role keys to frontend clients.
    """
    settings = get_settings()
    if not settings.supabase_configured:
        raise ServiceNotConfiguredError()
    return _cached_admin_client(
        settings.supabase_url, settings.supabase_service_role_key
    )


def get_supabase_anon() -> Optional[Client]:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_anon_key)
