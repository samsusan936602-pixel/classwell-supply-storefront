"""Conservative, offline image audit and private-media quarantine helpers.

This module intentionally accepts already-obtained bytes only.  Fetching is owned
by the crawler transport so an audit never performs an unapproved network request.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import re
from typing import Callable
from urllib.parse import urlsplit
from uuid import uuid4

import imagehash
from PIL import Image, ImageFilter, UnidentifiedImageError


MAX_IMAGE_BYTES = 6 * 1024 * 1024
MIN_SHORTEST_EDGE = 400
MIN_PIXELS = 400_000
_SUSPECT_PATH_TOKENS = frozenset({"watermark", "watermarked", "sample", "preview", "copyright"})
_FORMAT_DETAILS = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}
_SAFE_CANDIDATE_ID = re.compile(r"^[A-Za-z0-9_-]+$")

# Conservative pixel-content thresholds.  Every check fails safe: when a frame
# looks like an overlay, collage, size chart, or text-dominated packaging shot,
# the image is rejected rather than repaired, cropped, or de-watermarked.
_ANALYSIS_SIZE = 400
_EDGE_THRESHOLD = 40
_ALPHA_PARTIAL_FRACTION = 0.002
_CELL_GRID = 8
_CELL_ACTIVE_FRACTION = 0.01
_WIDESPREAD_CELL_FRACTION = 0.75
_LINE_EDGE_FRACTION = 0.85
_LINE_INTERIOR_BAND = (0.15, 0.85)
_BORDER_BAND_FRACTION = 0.10
_BORDER_EDGE_FRACTION = 0.25


@dataclass(frozen=True)
class ImageAuditResult:
    accepted: bool
    reasons: tuple[str, ...]
    source_url: str
    content_type: str | None = None
    width: int | None = None
    height: int | None = None
    sha256: str | None = None
    perceptual_hash: str | None = None
    suffix: str | None = None


@dataclass(frozen=True)
class QuarantinedImage:
    path: Path
    source_url: str
    content_type: str
    dimensions: tuple[int, int]
    sha256: str
    perceptual_hash: str
    quarantined_at: str
    rights_status: str = "unverified"


def audit_image_bytes(image_bytes: bytes, source_url: str) -> ImageAuditResult:
    """Accept only verified, high-resolution images without suspect URL tokens."""
    if len(image_bytes) > MAX_IMAGE_BYTES:
        return _rejected(source_url, "image-too-large")

    if _has_suspect_path_token(source_url):
        return _rejected(source_url, "suspected-watermark")

    try:
        with Image.open(BytesIO(image_bytes)) as inspection:
            image_format = inspection.format
            if image_format not in _FORMAT_DETAILS:
                return _rejected(source_url, "unsupported-or-corrupt-image")
            inspection.verify()

        with Image.open(BytesIO(image_bytes)) as image:
            width, height = image.size
            image.load()
            content_type, suffix = _FORMAT_DETAILS[image_format]
            reasons = _quality_reasons(width, height)
            if not reasons:
                reasons = _content_reasons(image)
            if reasons:
                return ImageAuditResult(
                    accepted=False,
                    reasons=reasons,
                    source_url=source_url,
                    content_type=content_type,
                    width=width,
                    height=height,
                    suffix=suffix,
                )
            perceptual_hash = str(imagehash.phash(image))
    except (OSError, UnidentifiedImageError, ValueError):
        return _rejected(source_url, "unsupported-or-corrupt-image")

    return ImageAuditResult(
        accepted=True,
        reasons=(),
        source_url=source_url,
        content_type=content_type,
        width=width,
        height=height,
        sha256=sha256(image_bytes).hexdigest(),
        perceptual_hash=perceptual_hash,
        suffix=suffix,
    )


def quarantine_image(
    image_bytes: bytes,
    audit: ImageAuditResult,
    *,
    candidate_id: str,
    quarantine_root: Path,
    temporary_input: Path | None = None,
    replace_file: Callable[[Path, Path], None] | None = None,
) -> QuarantinedImage | None:
    """Atomically retain an accepted image in private quarantine.

    Rejected media is never retained.  A caller-provided temporary source is
    always removed after this decision, including every rejection path.
    """
    try:
        if not audit.accepted:
            return None
        if not _SAFE_CANDIDATE_ID.fullmatch(candidate_id):
            raise ValueError("candidate_id must contain only letters, digits, underscores, or hyphens")
        if not _complete_audit_metadata(audit):
            raise ValueError("accepted image audit is missing required metadata")
        if sha256(image_bytes).hexdigest() != audit.sha256:
            raise ValueError("image bytes do not match their accepted audit")

        candidate_directory = quarantine_root / candidate_id
        candidate_directory.mkdir(parents=True, exist_ok=True)
        target = candidate_directory / f"{audit.sha256}{audit.suffix}"
        temporary_target = candidate_directory / f".{target.name}.{uuid4().hex}.tmp"
        replace = replace_file or _replace_media_file

        try:
            with temporary_target.open("xb") as output:
                output.write(image_bytes)
                output.flush()
                os.fsync(output.fileno())
            replace(temporary_target, target)
        finally:
            if temporary_target.exists():
                temporary_target.unlink()

        return QuarantinedImage(
            path=target,
            source_url=audit.source_url,
            content_type=audit.content_type,
            dimensions=(audit.width, audit.height),
            sha256=audit.sha256,
            perceptual_hash=audit.perceptual_hash,
            quarantined_at=datetime.now(timezone.utc).isoformat(),
        )
    finally:
        if temporary_input is not None and temporary_input.exists():
            temporary_input.unlink()


def _rejected(source_url: str, *reasons: str) -> ImageAuditResult:
    return ImageAuditResult(accepted=False, reasons=tuple(reasons), source_url=source_url)


def _replace_media_file(source: Path, destination: Path) -> None:
    source.replace(destination)


def _has_suspect_path_token(source_url: str) -> bool:
    path = urlsplit(source_url).path.lower()
    path_tokens = (token for token in re.split(r"[^a-z0-9]+", path) if token)
    return any(token in _SUSPECT_PATH_TOKENS for token in path_tokens)


def _quality_reasons(width: int, height: int) -> tuple[str, ...]:
    reasons: list[str] = []
    if min(width, height) < MIN_SHORTEST_EDGE:
        reasons.append("image-too-small")
    if width * height < MIN_PIXELS:
        reasons.append("image-insufficient-pixels")
    return tuple(reasons)


def _content_reasons(image: Image.Image) -> tuple[str, ...]:
    """Conservatively reject overlays and non-single-subject compositions.

    These heuristics never repair media: partially transparent pixels, tiled
    stripe or text patterns spread across the whole frame, full-width interior
    divider lines (collages, size charts), and busy border bands are treated as
    evidence that the frame is not one clean product subject.
    """
    reasons: list[str] = []
    if _partial_alpha_fraction(image) > _ALPHA_PARTIAL_FRACTION:
        reasons.append("suspected-watermark-overlay")

    metrics = _edge_metrics(image)
    if (
        "suspected-watermark-overlay" not in reasons
        and metrics.active_cell_fraction >= _WIDESPREAD_CELL_FRACTION
        and metrics.border_edge_fraction >= _BORDER_EDGE_FRACTION
        and not metrics.has_interior_divider_line
    ):
        reasons.append("suspected-watermark-overlay")
    elif (
        metrics.has_horizontal_divider_line and metrics.has_vertical_divider_line
    ) or metrics.border_edge_fraction >= _BORDER_EDGE_FRACTION:
        reasons.append("unclear-single-subject")
    return tuple(reasons)


def _partial_alpha_fraction(image: Image.Image) -> float:
    alpha_histogram = image.convert("RGBA").getchannel("A").histogram()
    partially_transparent = sum(alpha_histogram[1:255])
    total = image.width * image.height
    return partially_transparent / total if total else 0.0


@dataclass(frozen=True)
class _EdgeMetrics:
    active_cell_fraction: float
    has_horizontal_divider_line: bool
    has_vertical_divider_line: bool
    border_edge_fraction: float

    @property
    def has_interior_divider_line(self) -> bool:
        return self.has_horizontal_divider_line or self.has_vertical_divider_line


def _edge_metrics(image: Image.Image) -> _EdgeMetrics:
    analysis = image.convert("L").resize((_ANALYSIS_SIZE, _ANALYSIS_SIZE), Image.NEAREST)
    edges = analysis.filter(ImageFilter.FIND_EDGES)
    # Pillow copies the unfiltered 1px frame through 3x3 kernels; crop it so a
    # bright original border is never miscounted as edge activity.
    edges = edges.crop((1, 1, _ANALYSIS_SIZE - 1, _ANALYSIS_SIZE - 1))
    size = edges.width
    data = edges.point(lambda value: 255 if value > _EDGE_THRESHOLD else 0).tobytes()

    row_counts = [0] * size
    column_counts = [0] * size
    cell = size // _CELL_GRID
    cell_counts = [[0] * _CELL_GRID for _ in range(_CELL_GRID)]
    border_band = max(1, int(size * _BORDER_BAND_FRACTION))
    border_count = 0
    border_pixels = size * size - (size - 2 * border_band) ** 2

    for index, value in enumerate(data):
        if not value:
            continue
        row, column = divmod(index, size)
        row_counts[row] += 1
        column_counts[column] += 1
        cell_row, cell_column = min(row // cell, _CELL_GRID - 1), min(column // cell, _CELL_GRID - 1)
        cell_counts[cell_row][cell_column] += 1
        if (
            row < border_band
            or row >= size - border_band
            or column < border_band
            or column >= size - border_band
        ):
            border_count += 1

    active_threshold = cell * cell * _CELL_ACTIVE_FRACTION
    active_cells = sum(
        1 for cell_row in cell_counts for count in cell_row if count >= active_threshold
    )
    interior_start, interior_stop = (int(size * bound) for bound in _LINE_INTERIOR_BAND)
    line_threshold = size * _LINE_EDGE_FRACTION
    has_horizontal_line = any(
        row_counts[position] >= line_threshold
        for position in range(interior_start, interior_stop)
    )
    has_vertical_line = any(
        column_counts[position] >= line_threshold
        for position in range(interior_start, interior_stop)
    )
    return _EdgeMetrics(
        active_cell_fraction=active_cells / (_CELL_GRID * _CELL_GRID),
        has_horizontal_divider_line=has_horizontal_line,
        has_vertical_divider_line=has_vertical_line,
        border_edge_fraction=border_count / border_pixels if border_pixels else 0.0,
    )


def _complete_audit_metadata(audit: ImageAuditResult) -> bool:
    return all(
        value is not None
        for value in (
            audit.content_type,
            audit.width,
            audit.height,
            audit.sha256,
            audit.perceptual_hash,
            audit.suffix,
        )
    )
