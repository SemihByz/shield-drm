from datetime import datetime, timezone
import hashlib
import io
import math
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Sequence, Tuple

import pymupdf

from app.core.crypto import (
    decode_stego_license_bits,
    decrypt_forensic_payload,
    encode_stego_license_bits,
    encrypt_forensic_payload,
)

_FORENSIC_TAG_PREFIX = "DRM-TRACE:"
_VISIBLE_LICENSE_RE = re.compile(
    r"License:\s*([A-Z0-9]{2,8}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})",
    re.IGNORECASE,
)

# Multi-Channel Layer 2 Steganography Geometry (all ratios are scale-invariant)
# Channels 2A & 2B: Non-whitespace '.' glyph spacing (dx / fontsize)
_STEGO_TEXT_SIZE = 1.0
_STEGO_TEXT_BIT0_RATIO = 0.30
_STEGO_TEXT_BIT1_RATIO = 0.65
_STEGO_TEXT_THRESHOLD = 0.475
_STEGO_TEXT_MIN_RATIO = 0.16
_STEGO_TEXT_MAX_RATIO = 0.95

# Channel 2C: Micro-vector square spacing (dx / square_width)
_STEGO_VEC_SIZE = 0.2
_STEGO_VEC_BIT0_STEP = 0.6   # ratio 3.0
_STEGO_VEC_BIT1_STEP = 1.4   # ratio 7.0
_STEGO_VEC_THRESHOLD = 5.0
_STEGO_VEC_MIN_RATIO = 1.5
_STEGO_VEC_MAX_RATIO = 10.5

# Legacy space-spacing Layer 2 fallback
_LEGACY_SPACE_MIN = 0.12
_LEGACY_SPACE_MAX = 0.68
_LEGACY_SPACE_THRESHOLD = 0.36

_UNICODE_FONT_CANDIDATES = (
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
)


def _find_unicode_font_path() -> Optional[str]:
    for path_str in _UNICODE_FONT_CANDIDATES:
        if Path(path_str).is_file():
            return path_str
    return None


def _embed_dot_text_channel(
    page: pymupdf.Page,
    bits: Sequence[int],
    x_start: float,
    y_pos: float,
    font: pymupdf.Font,
    render_mode: int,
    opacity: float = 1.0,
) -> None:
    """Write a non-whitespace '.' character-spacing modulated bit sequence."""
    tw = pymupdf.TextWriter(page.rect)
    x = x_start
    for bit in bits:
        tw.append((x, y_pos), ".", font=font, fontsize=_STEGO_TEXT_SIZE)
        x += (
            _STEGO_TEXT_BIT1_RATIO if bit else _STEGO_TEXT_BIT0_RATIO
        ) * _STEGO_TEXT_SIZE
    tw.append((x, y_pos), ".", font=font, fontsize=_STEGO_TEXT_SIZE)
    if render_mode == 3:
        tw.write_text(page, render_mode=3)
    else:
        tw.write_text(
            page,
            render_mode=render_mode,
            color=(0.99, 0.99, 0.99),
            opacity=opacity,
        )


def _embed_vector_channel(
    page: pymupdf.Page,
    bits: Sequence[int],
    x_start: float,
    y_pos: float,
) -> None:
    """
    Draw a tiny 0.2pt x 0.2pt ultra-low-opacity micro-vector square sequence.
    Survives metadata wiping, render_mode=3 stripping, font subsetting/outlining,
    and page rescaling (e.g., Print-to-PDF / Fit-to-A4).
    """
    shape = page.new_shape()
    x = x_start
    sz = _STEGO_VEC_SIZE
    for bit in bits:
        shape.draw_rect(pymupdf.Rect(x, y_pos, x + sz, y_pos + sz))
        x += _STEGO_VEC_BIT1_STEP if bit else _STEGO_VEC_BIT0_STEP
    shape.draw_rect(pymupdf.Rect(x, y_pos, x + sz, y_pos + sz))
    shape.finish(color=None, fill=(0.99, 0.99, 0.99), fill_opacity=0.01)
    shape.commit()


def _embed_stego_layer(
    page: pymupdf.Page,
    bits: Sequence[int],
    page_index: int,
    font: pymupdf.Font,
) -> None:
    """
    Embed redundant multi-channel Layer 2 steganography inside safe interior
    coordinates so it survives metadata wiping, footer cropping, page rescaling,
    and PDF sanitization tools.
    """
    rect = page.rect
    x_start = (
        rect.x0 + 8.0
        if rect.width < 160.0
        else rect.x0 + max(24.0, (rect.width - 150.0) * 0.15)
    )

    y_2a = rect.y0 + rect.height * (0.28 if page_index % 2 == 0 else 0.34)
    y_2b = rect.y0 + rect.height * (0.52 if page_index % 2 == 0 else 0.58)
    y_2c = rect.y0 + rect.height * (0.72 if page_index % 2 == 0 else 0.66)

    # Channel 2A: Invisible render_mode=3 non-whitespace '.' spacing
    _embed_dot_text_channel(
        page, bits, x_start=x_start, y_pos=y_2a, font=font, render_mode=3
    )
    # Channel 2B: Ultra-low-opacity render_mode=0 '.' spacing (survives render_mode=3 strippers)
    _embed_dot_text_channel(
        page,
        bits,
        x_start=x_start,
        y_pos=y_2b,
        font=font,
        render_mode=0,
        opacity=0.01,
    )
    # Channel 2C: Micro-vector square spacing (survives font/text stripping & rescaling)
    _embed_vector_channel(page, bits, x_start=x_start, y_pos=y_2c)


def _decode_ratio_sequence(
    pts: Sequence[Tuple[float, float, float]],
    min_ratio: float,
    max_ratio: float,
    threshold: float,
) -> Optional[Dict[str, Any]]:
    """Decode scale-invariant spacing ratios (dx / unit_size) into a verified frame."""
    if len(pts) < 64:
        return None

    bit_runs: List[List[int]] = [[]]
    for i in range(len(pts) - 1):
        unit = pts[i][2]
        if unit <= 0:
            continue
        dx = math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
        ratio = dx / unit
        if min_ratio <= ratio <= max_ratio:
            bit_runs[-1].append(1 if ratio >= threshold else 0)
        elif bit_runs[-1]:
            bit_runs.append([])

    for run in bit_runs:
        decoded = decode_stego_license_bits(run)
        if decoded is not None:
            return decoded
    return None


def _extract_dot_text_stego(page: pymupdf.Page) -> Optional[Dict[str, Any]]:
    """Extract Channels 2A & 2B: scale-invariant '.' character-spacing steganography."""
    raw = page.get_text("rawdict")
    by_y: Dict[float, List[Tuple[float, float, float]]] = {}
    by_x: Dict[float, List[Tuple[float, float, float]]] = {}

    for blk in raw.get("blocks", []):
        for ln in blk.get("lines", []):
            for sp in ln.get("spans", []):
                size = float(sp.get("size", 0.0))
                if not (0.2 <= size <= 4.0):
                    continue
                for c in sp.get("chars", []):
                    if c.get("c") == ".":
                        px = float(c["origin"][0])
                        py = float(c["origin"][1])
                        by_y.setdefault(round(py, 1), []).append((px, py, size))
                        by_x.setdefault(round(px, 1), []).append((px, py, size))

    for pts in by_y.values():
        if len(pts) >= 64:
            decoded = _decode_ratio_sequence(
                sorted(pts, key=lambda t: t[0]),
                min_ratio=_STEGO_TEXT_MIN_RATIO,
                max_ratio=_STEGO_TEXT_MAX_RATIO,
                threshold=_STEGO_TEXT_THRESHOLD,
            )
            if decoded is not None:
                return decoded

    for pts in by_x.values():
        if len(pts) >= 64:
            decoded = _decode_ratio_sequence(
                sorted(pts, key=lambda t: t[1]),
                min_ratio=_STEGO_TEXT_MIN_RATIO,
                max_ratio=_STEGO_TEXT_MAX_RATIO,
                threshold=_STEGO_TEXT_THRESHOLD,
            )
            if decoded is not None:
                return decoded

    return None


def _extract_vector_stego(page: pymupdf.Page) -> Optional[Dict[str, Any]]:
    """Extract Channel 2C: scale-invariant micro-vector square spacing steganography."""
    by_y: Dict[float, List[Tuple[float, float, float]]] = {}
    by_x: Dict[float, List[Tuple[float, float, float]]] = {}

    for drawing in page.get_drawings():
        items = drawing.get("items", [])
        re_rects = [item[1] for item in items if item[0] == "re"]
        if not re_rects and len(items) <= 5:
            # Some PDF rewriters convert a rectangle into 4 line segments
            re_rects = [drawing["rect"]]

        for r in re_rects:
            w = float(r.width)
            h = float(r.height)
            if 0.03 <= w <= 2.5 and 0.03 <= h <= 2.5 and abs(w - h) <= max(0.05, w * 0.25):
                cx = float(r.x0) + w / 2.0
                cy = float(r.y0) + h / 2.0
                by_y.setdefault(round(cy, 1), []).append((cx, cy, w))
                by_x.setdefault(round(cx, 1), []).append((cx, cy, h))

    for pts in by_y.values():
        if len(pts) >= 64:
            decoded = _decode_ratio_sequence(
                sorted(pts, key=lambda t: t[0]),
                min_ratio=_STEGO_VEC_MIN_RATIO,
                max_ratio=_STEGO_VEC_MAX_RATIO,
                threshold=_STEGO_VEC_THRESHOLD,
            )
            if decoded is not None:
                return decoded

    for pts in by_x.values():
        if len(pts) >= 64:
            decoded = _decode_ratio_sequence(
                sorted(pts, key=lambda t: t[1]),
                min_ratio=_STEGO_VEC_MIN_RATIO,
                max_ratio=_STEGO_VEC_MAX_RATIO,
                threshold=_STEGO_VEC_THRESHOLD,
            )
            if decoded is not None:
                return decoded

    return None


def _extract_legacy_space_stego(page: pymupdf.Page) -> Optional[Dict[str, Any]]:
    """Backwards-compatible decoder for earlier space-spacing Layer 2 PDFs."""
    raw = page.get_text("rawdict")
    by_y: Dict[float, List[Tuple[float, float, float]]] = {}
    for blk in raw.get("blocks", []):
        for ln in blk.get("lines", []):
            for sp in ln.get("spans", []):
                size = float(sp.get("size", 0.0))
                if not (0.4 <= size <= 1.5):
                    continue
                for c in sp.get("chars", []):
                    if c.get("c") == " ":
                        px = float(c["origin"][0])
                        py = float(c["origin"][1])
                        by_y.setdefault(round(py, 1), []).append((px, py, size))

    for pts in by_y.values():
        if len(pts) >= 64:
            decoded = _decode_ratio_sequence(
                sorted(pts, key=lambda t: t[0]),
                min_ratio=_LEGACY_SPACE_MIN,
                max_ratio=_LEGACY_SPACE_MAX,
                threshold=_LEGACY_SPACE_THRESHOLD,
            )
            if decoded is not None:
                return decoded
    return None


def _extract_stego_layer(doc: pymupdf.Document) -> Optional[Dict[str, Any]]:
    """
    Scan PDF pages across all Layer 2 steganographic channels:
    1. Non-whitespace '.' spacing (Channels 2A & 2B)
    2. Micro-vector square spacing (Channel 2C)
    3. Legacy space spacing
    """
    for page in doc:
        for extractor in (
            _extract_dot_text_stego,
            _extract_vector_stego,
            _extract_legacy_space_stego,
        ):
            decoded = extractor(page)
            if decoded is not None:
                return decoded
    return None


def _extract_visible_license_fallback(doc: pymupdf.Document) -> Optional[str]:
    """
    Last-resort fallback: if a tool stripped both metadata and all invisible layers
    while preserving visible watermark text, extract the printed license key.
    """
    for page in doc:
        text = page.get_text() or ""
        normalized = (
            text.replace("\xa0", " ")
            .replace("\xad", "-")
            .replace("\u2010", "-")
            .replace("\u2011", "-")
            .replace("\u2013", "-")
            .replace("\u2014", "-")
        )
        match = _VISIBLE_LICENSE_RE.search(normalized)
        if match:
            return match.group(1).strip().upper()
    return None


def apply_dynamic_watermark(
    source_path: Optional[str] = None,
    customer_name: str = "",
    customer_email: str = "",
    license_key: str = "",
    product_id: str = "",
    ip_address: str = "",
    license_id: Optional[str] = None,
    source_bytes: Optional[bytes] = None,
) -> Tuple[io.BytesIO, str]:
    """
    Create an in-memory copy of the original PDF without modifying the source file.
    1. Stamps a semi-transparent visible watermark in the bottom corner of every page
       (with Unicode font support for Turkish characters).
    2. Embeds an encrypted Fernet forensic payload into PDF metadata (Layer 1).
    3. Embeds multi-channel scale-invariant Layer 2 steganography (invisible text
       spacing, ultra-low-opacity text spacing, and micro-vector path spacing) so
       leaks remain traceable even if metadata is wiped, pages are rescaled, or
       the visible footer is cropped.

    Returns (in_memory_pdf_stream, forensic_hash).
    """
    downloaded_at = datetime.now(timezone.utc)
    timestamp_str = downloaded_at.strftime("%Y-%m-%d %H:%M:%S UTC")

    forensic_payload: Dict[str, Any] = {
        "license_id": license_id,
        "license_key": license_key,
        "product_id": product_id,
        "customer_name": customer_name,
        "customer_email": customer_email,
        "ip_address": ip_address,
        "downloaded_at": downloaded_at.isoformat(),
    }
    forensic_token = encrypt_forensic_payload(forensic_payload)
    forensic_hash = hashlib.sha256(forensic_token.encode("utf-8")).hexdigest()

    stego_bits = encode_stego_license_bits(
        license_id=license_id,
        license_key=license_key,
    )
    stego_font = pymupdf.Font("helv")
    unicode_font_path = _find_unicode_font_path()

    line1_text = f"Licensed to: {customer_name} ({customer_email})"
    line2_text = f"License: {license_key} | {timestamp_str}"
    needs_unicode_font = not line1_text.isascii()

    if source_bytes is not None:
        doc = pymupdf.open(stream=source_bytes, filetype="pdf")
    elif source_path:
        doc = pymupdf.open(source_path)
    else:
        raise ValueError("Either source_path or source_bytes must be provided.")
    try:
        for page_index, page in enumerate(doc):
            rect = page.rect
            margin_x = 24
            box_height = 34
            margin_bottom = 14

            top_y = max(rect.y0, rect.y1 - box_height - margin_bottom)
            right_x = max(rect.x0 + margin_x + 100, rect.x1 - margin_x)

            line1_rect = pymupdf.Rect(rect.x0 + margin_x, top_y, right_x, top_y + 16)
            line2_rect = pymupdf.Rect(
                rect.x0 + margin_x,
                top_y + 13,
                right_x,
                max(rect.y0 + box_height, rect.y1 - margin_bottom),
            )

            line1_kwargs: Dict[str, Any] = {
                "fontsize": 8.5,
                "color": (0.35, 0.38, 0.45),
                "fill_opacity": 0.38,
                "align": pymupdf.TEXT_ALIGN_LEFT,
            }
            if needs_unicode_font and unicode_font_path:
                line1_kwargs["fontname"] = "wm_unicode"
                line1_kwargs["fontfile"] = unicode_font_path
            else:
                line1_kwargs["fontname"] = "helv"

            page.insert_textbox(line1_rect, line1_text, **line1_kwargs)
            page.insert_textbox(
                line2_rect,
                line2_text,
                fontsize=8.5,
                fontname="helv",
                color=(0.35, 0.38, 0.45),
                fill_opacity=0.38,
                align=pymupdf.TEXT_ALIGN_LEFT,
            )

            # Layer 2: Multi-channel invisible steganography inside page stream
            _embed_stego_layer(
                page=page,
                bits=stego_bits,
                page_index=page_index,
                font=stego_font,
            )

        existing_meta = doc.metadata or {}
        existing_keywords = (existing_meta.get("keywords") or "").strip()
        cleaned_keywords = re.sub(r"DRM-TRACE:\S+", "", existing_keywords).strip()
        new_keywords = (
            f"{cleaned_keywords} {_FORENSIC_TAG_PREFIX}{forensic_token}".strip()
        )

        doc.set_metadata(
            {
                **existing_meta,
                "author": existing_meta.get("author") or customer_name,
                "subject": f"DRM Protected Copy | Ref: {forensic_hash[:16]}",
                "keywords": new_keywords,
            }
        )

        output_buffer = io.BytesIO()
        doc.save(output_buffer, garbage=4, deflate=True)
        output_buffer.seek(0)
        return output_buffer, forensic_hash
    finally:
        doc.close()


def inspect_pdf_forensics(
    pdf_bytes: bytes,
    max_pages: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Extract and verify Layer 1 (encrypted PDF metadata), Layer 2 (multi-channel
    invisible steganography), and as a last resort visible watermark fallback.
    """
    try:
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError("Uploaded file is not a valid PDF document.") from exc

    try:
        if max_pages is not None and len(doc) > max_pages:
            raise ValueError(
                f"PDF exceeds maximum inspectable page limit ({max_pages} pages)."
            )

        # Layer 1: Encrypted Fernet Metadata
        metadata = doc.metadata or {}
        keywords = metadata.get("keywords") or ""
        match = re.search(rf"{re.escape(_FORENSIC_TAG_PREFIX)}(\S+)", keywords)

        layer1_payload: Optional[Dict[str, Any]] = None
        forensic_hash: Optional[str] = None
        layer1_tampered = False

        if match:
            token = match.group(1)
            try:
                layer1_payload = decrypt_forensic_payload(token)
                forensic_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
            except ValueError:
                layer1_tampered = True

        # Layer 2: Multi-Channel Invisible Steganographic Page Layer
        stego_info = _extract_stego_layer(doc)

        layer1_ok = layer1_payload is not None
        layer2_ok = stego_info is not None

        if layer1_ok and layer2_ok:
            method = "metadata_and_steganography"
            message = (
                "Forensic watermark verified via both Layer 1 (encrypted metadata) "
                "and Layer 2 (invisible steganography)."
            )
        elif layer1_ok:
            method = "metadata_only"
            message = "Forensic watermark decrypted from Layer 1 (encrypted metadata)."
        elif layer2_ok:
            method = "steganography_only"
            message = (
                "PDF metadata was stripped or tampered, but license ID was recovered "
                "from Layer 2 (invisible steganography)."
            )
        else:
            # Last-resort fallback: visible watermark license key in page text
            visible_key = _extract_visible_license_fallback(doc)
            if visible_key:
                return {
                    "detected": True,
                    "detection_method": "visible_watermark_fallback",
                    "layer1_metadata_present": False,
                    "layer2_steganography_present": False,
                    "metadata_stripped": True,
                    "stego_license_id": None,
                    "stego_license_key": visible_key,
                    "forensic_hash": None,
                    "payload": None,
                    "message": (
                        "Metadata and invisible layers were stripped, but license key "
                        "was recovered from the visible watermark text."
                    ),
                }

            if layer1_tampered:
                raise ValueError("Invalid or tampered forensic watermark token.")
            return {
                "detected": False,
                "detection_method": None,
                "layer1_metadata_present": False,
                "layer2_steganography_present": False,
                "metadata_stripped": False,
                "stego_license_id": None,
                "stego_license_key": None,
                "forensic_hash": None,
                "payload": None,
                "message": "No forensic DRM watermark found in PDF metadata or steganographic layer.",
            }

        return {
            "detected": True,
            "detection_method": method,
            "layer1_metadata_present": layer1_ok,
            "layer2_steganography_present": layer2_ok,
            "metadata_stripped": (not layer1_ok) and layer2_ok,
            "stego_license_id": stego_info.get("license_id") if stego_info else None,
            "stego_license_key": stego_info.get("license_key") if stego_info else None,
            "forensic_hash": forensic_hash,
            "payload": layer1_payload,
            "message": message,
        }
    finally:
        doc.close()
