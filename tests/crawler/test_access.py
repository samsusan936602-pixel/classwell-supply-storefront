from scripts.catalog.crawler.access import (
    AccessDecision,
    crawl_delay_seconds,
    decide_access,
    retry_delay_seconds,
)


def test_denied_robots_never_becomes_fetch_eligible() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nDisallow: /\n",
        url="https://supplier.example/products/planner",
        access_review_approved=True,
    )

    assert decision == AccessDecision.ROBOTS_DISALLOWED


def test_path_specific_allow_rule_can_override_a_broader_disallow() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nDisallow: /products/\nAllow: /products/planner\n",
        url="https://supplier.example/products/planner",
        access_review_approved=True,
    )

    assert decision == AccessDecision.ALLOWED


def test_missing_human_access_review_blocks_fetch_even_when_robots_allows() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nAllow: /\n",
        url="https://supplier.example/products/planner",
        access_review_approved=False,
    )

    assert decision == AccessDecision.ACCESS_NOT_APPROVED


def test_crawl_delay_directive_keeps_an_allowed_path_fetch_eligible() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nCrawl-delay: 10\nAllow: /\n",
        url="https://supplier.example/products/planner",
        access_review_approved=True,
    )

    assert decision == AccessDecision.ALLOWED


def test_crawl_delay_seconds_returns_largest_valid_declared_delay() -> None:
    robots_text = "User-agent: *\nCrawl-delay: 2\nCrawl-delay: 10\nAllow: /\n"

    assert crawl_delay_seconds(robots_text) == 10.0


def test_crawl_delay_seconds_ignores_invalid_and_negative_values() -> None:
    robots_text = "User-agent: *\nCrawl-delay: -1\nCrawl-delay: nope\nAllow: /\n"

    assert crawl_delay_seconds(robots_text) == 0.0


def test_missing_or_malformed_robots_is_unknown() -> None:
    url = "https://supplier.example/products/planner"

    assert decide_access(None, url, True) == AccessDecision.ROBOTS_UNKNOWN
    assert decide_access("User-agent", url, True) == AccessDecision.ROBOTS_UNKNOWN
    assert (
        decide_access("User-agent: *\nDisallow\n", url, True)
        == AccessDecision.ROBOTS_UNKNOWN
    )


def test_retry_after_takes_priority_over_exponential_backoff() -> None:
    assert retry_delay_seconds(attempt=1, retry_after="7") == 7.0
    assert retry_delay_seconds(attempt=2, retry_after=None) == 2.0


def test_invalid_retry_after_uses_capped_exponential_backoff() -> None:
    assert retry_delay_seconds(attempt=6, retry_after="tomorrow") == 30.0
    assert retry_delay_seconds(attempt=1, retry_after="-1") == 1.0


def test_valid_retry_after_is_capped_to_thirty_seconds() -> None:
    assert retry_delay_seconds(attempt=1, retry_after="31") == 30.0
    assert retry_delay_seconds(attempt=1, retry_after="1e100") == 30.0
