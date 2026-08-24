from __future__ import annotations

import math
from enum import StrEnum
from urllib.robotparser import RobotFileParser


class AccessDecision(StrEnum):
    ALLOWED = "allowed"
    ROBOTS_DISALLOWED = "robots-disallowed"
    ROBOTS_UNKNOWN = "robots-unknown"
    ACCESS_NOT_APPROVED = "access-not-approved"


def decide_access(
    robots_text: str | None,
    url: str,
    access_review_approved: bool,
) -> AccessDecision:
    """Return a fail-closed fetch decision for one URL."""
    if not _is_parseable_robots(robots_text):
        return AccessDecision.ROBOTS_UNKNOWN

    parser = RobotFileParser()
    try:
        parser.parse(robots_text.splitlines())
        is_allowed = parser.can_fetch("*", url)
    except (TypeError, ValueError):
        return AccessDecision.ROBOTS_UNKNOWN

    if not is_allowed:
        return AccessDecision.ROBOTS_DISALLOWED
    if not access_review_approved:
        return AccessDecision.ACCESS_NOT_APPROVED
    return AccessDecision.ALLOWED


def retry_delay_seconds(attempt: int, retry_after: object | None) -> float:
    """Use a valid numeric Retry-After, otherwise capped exponential backoff."""
    delay = _nonnegative_number(retry_after)
    if delay is not None:
        return min(delay, 30.0)
    return float(min(2 ** (max(attempt, 1) - 1), 30))


def crawl_delay_seconds(robots_text: str | None) -> float:
    """Return the largest valid Crawl-delay declared in robots text, or zero."""
    if not isinstance(robots_text, str):
        return 0.0

    delays = []
    for raw_line in robots_text.splitlines():
        line = raw_line.split("#", maxsplit=1)[0].strip()
        directive, separator, value = line.partition(":")
        if separator and directive.strip().lower() == "crawl-delay":
            delay = _nonnegative_number(value.strip())
            if delay is not None:
                delays.append(delay)
    return max(delays, default=0.0)


def _is_parseable_robots(robots_text: str | None) -> bool:
    if not isinstance(robots_text, str) or not robots_text.strip():
        return False

    has_user_agent = False
    for raw_line in robots_text.splitlines():
        line = raw_line.split("#", maxsplit=1)[0].strip()
        if not line:
            continue
        directive, separator, value = line.partition(":")
        name = directive.strip().lower()
        if not separator or name not in {
            "user-agent",
            "allow",
            "disallow",
            "sitemap",
            "crawl-delay",
        }:
            return False
        if name == "user-agent":
            if not value.strip():
                return False
            has_user_agent = True
        elif name == "sitemap" and not value.strip():
            return False
        elif name == "crawl-delay" and _nonnegative_number(value.strip()) is None:
            return False
    return has_user_agent


def _nonnegative_number(value: object | None) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(parsed) or parsed < 0:
        return None
    return parsed
