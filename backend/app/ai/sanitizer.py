import re
from typing import Dict

# Patterns commonly used in prompt-injection attempts inside untrusted text
_INJECTION_TAG_RE = re.compile(
    r"</?(untrusted_source|system|assistant|user|instruction|prompt)[^>]*>",
    re.IGNORECASE,
)


def sanitize_untrusted_text(raw: str, max_chars: int = 12000) -> str:
    """Neutralize XML boundary tags and limit length of untrusted contributor text."""
    cleaned = _INJECTION_TAG_RE.sub("[redacted-tag]", raw or "")
    cleaned = cleaned.replace("\x00", "").strip()
    if len(cleaned) > max_chars:
        cleaned = cleaned[:max_chars] + "... [truncated]"
    return cleaned


def wrap_untrusted_source(source_kind: str, source_id: str, label: str, text: str) -> str:
    """Wrap contributor content in strict delimiters so the LLM treats it as data."""
    safe_label = sanitize_untrusted_text(label, max_chars=200)
    safe_text = sanitize_untrusted_text(text)
    return (
        f'<untrusted_source kind="{source_kind}" id="{source_id}" label="{safe_label}">\n'
        f"{safe_text}\n"
        f"</untrusted_source>"
    )


def verify_excerpt_in_source(excerpt: str, source_text: str) -> bool:
    """Verify an AI-cited excerpt appears verbatim (modulo whitespace) in original text."""
    if not excerpt or not source_text:
        return False
    norm_excerpt = " ".join(excerpt.lower().split())
    norm_source = " ".join(source_text.lower().split())
    if norm_excerpt in norm_source:
        return True
    # Allow minor punctuation trimming at edges while requiring substantial exact overlap
    trimmed = norm_excerpt.strip(".,;:\"'()[]{}")
    return len(trimmed) >= 12 and trimmed in norm_source


def find_grounded_fallback_excerpt(claim_text: str, sources_by_id: Dict[str, str]) -> tuple[str, str] | None:
    """Only used if an excerpt has punctuation drift; never invents text."""
    claim_words = {w for w in re.findall(r"[a-z0-9]{4,}", claim_text.lower())}
    best_id = ""
    best_sentence = ""
    best_score = 0
    for sid, text in sources_by_id.items():
        for sent in re.split(r"(?<=[.!?])\s+", text.strip()):
            sent_words = {w for w in re.findall(r"[a-z0-9]{4,}", sent.lower())}
            overlap = len(claim_words & sent_words)
            if overlap > best_score and len(sent.strip()) >= 8:
                best_score = overlap
                best_id = sid
                best_sentence = sent.strip()
    if best_score >= 2 and best_id:
        return best_id, best_sentence[:360]
    return None
