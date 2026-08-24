from __future__ import annotations

from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw
import pytest

from scripts.catalog.crawler.images import audit_image_bytes, quarantine_image


def png_bytes(size: tuple[int, int]) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, "white").save(buffer, format="PNG")
    return buffer.getvalue()


def encoded(image: Image.Image) -> bytes:
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def test_rejects_low_resolution_image() -> None:
    result = audit_image_bytes(png_bytes((300, 300)), "https://supplier.example/image.png")

    assert result.accepted is False
    assert "image-too-small" in result.reasons
    assert result.sha256 is None
    assert result.perceptual_hash is None


def test_rejects_suspected_watermark_url_before_hashing() -> None:
    result = audit_image_bytes(
        png_bytes((1600, 1600)),
        "https://supplier.example/assets/watermarked-preview.png?image=product",
    )

    assert result.accepted is False
    assert "suspected-watermark" in result.reasons
    assert result.sha256 is None
    assert result.perceptual_hash is None


def test_accepts_large_plain_image_with_hashes() -> None:
    result = audit_image_bytes(png_bytes((1600, 1600)), "https://supplier.example/product.png")

    assert result.accepted is True
    assert len(result.sha256 or "") == 64
    assert result.perceptual_hash
    assert result.width == 1600
    assert result.height == 1600
    assert result.content_type == "image/png"


def test_accepts_clean_645_square_jpeg() -> None:
    image = Image.new("RGB", (645, 645), (245, 243, 238))
    draw = ImageDraw.Draw(image)
    draw.rectangle((210, 190, 435, 455), fill=(46, 74, 66))

    buffer = BytesIO()
    image.save(buffer, format="JPEG")
    result = audit_image_bytes(buffer.getvalue(), "https://supplier.example/assets/product-645.jpg")

    assert result.accepted is True
    assert result.width == 645
    assert result.height == 645
    assert result.reasons == ()
    assert result.content_type == "image/jpeg"
    assert result.suffix == ".jpg"
    assert result.sha256
    assert result.perceptual_hash


def test_rejects_files_over_six_megabytes_before_decoding() -> None:
    result = audit_image_bytes(b"x" * (6 * 1024 * 1024 + 1), "https://supplier.example/image.jpg")

    assert result.accepted is False
    assert result.reasons == ("image-too-large",)
    assert result.sha256 is None


def test_rejects_corrupt_and_unsupported_media() -> None:
    result = audit_image_bytes(b"not an image", "https://supplier.example/document.pdf")

    assert result.accepted is False
    assert result.reasons == ("unsupported-or-corrupt-image",)
    assert result.sha256 is None


def test_quarantine_atomically_retains_unverified_rights_metadata(tmp_path: Path) -> None:
    source_url = "https://supplier.example/assets/product.png"
    result = audit_image_bytes(png_bytes((1600, 1600)), source_url)

    quarantined = quarantine_image(
        png_bytes((1600, 1600)),
        result,
        candidate_id="candidate-001",
        quarantine_root=tmp_path / "media-quarantine",
    )

    assert quarantined is not None
    assert quarantined.path.exists()
    assert quarantined.path.read_bytes().startswith(b"\x89PNG")
    assert quarantined.source_url == source_url
    assert quarantined.rights_status == "unverified"
    assert quarantined.content_type == "image/png"
    assert quarantined.dimensions == (1600, 1600)
    assert quarantined.sha256 == result.sha256
    assert quarantined.perceptual_hash == result.perceptual_hash
    assert quarantined.quarantined_at
    assert not list(quarantined.path.parent.glob("*.tmp"))


def test_rejected_media_removes_temporary_input_without_writing_quarantine(tmp_path: Path) -> None:
    temporary_input = tmp_path / "media-tmp" / "rejected.bin"
    temporary_input.parent.mkdir()
    temporary_input.write_bytes(b"not an image")
    result = audit_image_bytes(temporary_input.read_bytes(), "https://supplier.example/assets/sample.png")

    quarantined = quarantine_image(
        temporary_input.read_bytes(),
        result,
        candidate_id="candidate-001",
        quarantine_root=tmp_path / "media-quarantine",
        temporary_input=temporary_input,
    )

    assert quarantined is None
    assert not temporary_input.exists()
    assert not (tmp_path / "media-quarantine").exists()


def test_quarantine_refuses_bytes_that_differ_from_the_accepted_audit(tmp_path: Path) -> None:
    result = audit_image_bytes(png_bytes((1600, 1600)), "https://supplier.example/product.png")

    with pytest.raises(ValueError, match="do not match"):
        quarantine_image(
            b"not the audited image bytes",
            result,
            candidate_id="candidate-001",
            quarantine_root=tmp_path / "media-quarantine",
        )

    assert not (tmp_path / "media-quarantine").exists()


def test_rejects_semi_transparent_pixel_overlay_as_suspected_watermark() -> None:
    image = Image.new("RGBA", (1600, 1600), (255, 255, 255, 255))
    draw = ImageDraw.Draw(image)
    draw.rectangle((200, 700, 1400, 900), fill=(120, 120, 120, 128))

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is False
    assert "suspected-watermark-overlay" in result.reasons
    assert result.sha256 is None
    assert result.perceptual_hash is None


def test_rejects_tiled_diagonal_stripe_watermark_in_clean_url_pixels() -> None:
    image = Image.new("RGB", (1600, 1600), "white")
    draw = ImageDraw.Draw(image)
    for offset in range(-1600, 1600, 60):
        draw.line((offset, 0, offset + 1600, 1600), fill=(140, 140, 140), width=6)

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is False
    assert "suspected-watermark-overlay" in result.reasons


def test_accepts_single_product_cover_with_normal_title_text_and_spiral_binding() -> None:
    image = Image.new("RGB", (1600, 1600), (245, 243, 238))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((80, 60, 1520, 1540), radius=45, fill=(47, 178, 186))
    for y in range(120, 1500, 100):
        draw.arc((30, y - 38, 130, y + 38), 0, 360, fill=(10, 10, 10), width=16)
    for y in range(150, 1350, 190):
        draw.rounded_rectangle((330, y, 1260, y + 78), radius=20, fill=(250, 170, 90))
        draw.ellipse((980, y + 100, 1380, y + 470), fill=(245, 210, 90))
        draw.arc((650, y + 90, 1190, y + 570), 220, 350, fill=(255, 255, 255), width=25)

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/planner-cover.png")

    assert result.accepted is True
    assert result.reasons == ()


def test_rejects_collage_grid_as_not_a_single_product_subject() -> None:
    image = Image.new("RGB", (1600, 1600), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 800, 800), fill=(200, 40, 40))
    draw.rectangle((800, 0, 1600, 800), fill=(240, 220, 90))
    draw.rectangle((0, 800, 800, 1600), fill=(60, 90, 200))
    draw.rectangle((800, 800, 1600, 1600), fill=(90, 200, 120))
    draw.line((0, 800, 1600, 800), fill=(0, 0, 0), width=8)
    draw.line((800, 0, 800, 1600), fill=(0, 0, 0), width=8)

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is False
    assert "unclear-single-subject" in result.reasons


def test_accepts_single_product_with_one_internal_divider() -> None:
    image = Image.new("RGB", (1600, 1600), (245, 243, 238))
    draw = ImageDraw.Draw(image)
    draw.rectangle((260, 260, 1340, 1340), fill=(46, 74, 66))
    draw.line((0, 800, 1600, 800), fill=(20, 20, 20), width=12)

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is True
    assert result.reasons == ()


def test_rejects_frame_filling_dense_text_blocks_as_unclear_subject() -> None:
    image = Image.new("RGB", (1600, 1600), "white")
    draw = ImageDraw.Draw(image)
    for x in range(10, 1600, 40):
        for y in range(10, 1600, 24):
            draw.rectangle((x, y, x + 24, y + 8), fill=(40, 40, 40))

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is False
    assert "unclear-single-subject" in result.reasons


def test_accepts_centered_single_subject_on_clean_background() -> None:
    image = Image.new("RGB", (1600, 1600), (245, 243, 238))
    draw = ImageDraw.Draw(image)
    draw.rectangle((520, 480, 1080, 1120), fill=(46, 74, 66))
    draw.rectangle((560, 520, 1040, 620), fill=(228, 220, 200))

    result = audit_image_bytes(encoded(image), "https://supplier.example/assets/product.png")

    assert result.accepted is True
    assert result.reasons == ()
    assert result.sha256 and result.perceptual_hash


def test_replace_failure_preserves_previous_quarantined_file_and_leaves_no_tmp(tmp_path: Path) -> None:
    image_bytes = png_bytes((1600, 1600))
    result = audit_image_bytes(image_bytes, "https://supplier.example/product.png")
    quarantine_root = tmp_path / "media-quarantine"
    candidate_directory = quarantine_root / "candidate-001"
    candidate_directory.mkdir(parents=True)
    target = candidate_directory / f"{result.sha256}{result.suffix}"
    target.write_bytes(b"previous quarantined bytes")
    temporary_input = tmp_path / "media-tmp" / "download.bin"
    temporary_input.parent.mkdir()
    temporary_input.write_bytes(image_bytes)

    def failing_replace(source: Path, destination: Path) -> None:
        raise OSError("simulated replace failure")

    with pytest.raises(OSError, match="simulated replace failure"):
        quarantine_image(
            image_bytes,
            result,
            candidate_id="candidate-001",
            quarantine_root=quarantine_root,
            temporary_input=temporary_input,
            replace_file=failing_replace,
        )

    assert target.read_bytes() == b"previous quarantined bytes"
    assert not list(candidate_directory.glob("*.tmp"))
    assert [path.name for path in candidate_directory.iterdir()] == [target.name]
    assert not temporary_input.exists()


def test_write_failure_before_replace_leaves_no_partial_files(tmp_path: Path) -> None:
    image_bytes = png_bytes((1600, 1600))
    result = audit_image_bytes(image_bytes, "https://supplier.example/product.png")
    quarantine_root = tmp_path / "media-quarantine"

    def failing_replace(source: Path, destination: Path) -> None:
        raise OSError("simulated write failure")

    with pytest.raises(OSError):
        quarantine_image(
            image_bytes,
            result,
            candidate_id="candidate-001",
            quarantine_root=quarantine_root,
            replace_file=failing_replace,
        )

    candidate_directory = quarantine_root / "candidate-001"
    assert not any(candidate_directory.iterdir())
