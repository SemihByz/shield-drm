import hashlib
import hmac
import json
import re
import secrets
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

# Unambiguous Base32-like alphabet (excludes 0, O, 1, I) for human-readable license keys
_KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _random_segment(length: int = 4) -> str:
    return "".join(secrets.choice(_KEY_ALPHABET) for _ in range(length))


def normalize_prefix(raw_prefix: str) -> str:
    """Sanitize a product slug prefix to 2-8 uppercase alphanumeric chars."""
    cleaned = re.sub(r"[^A-Za-z0-9]", "", raw_prefix).upper()
    return (cleaned[:8] or "PROD")


def compute_license_hmac(product_id: str, key_body: str) -> str:
    """Compute full 64-char hex HMAC-SHA256 signature for a license key body."""
    message = f"{product_id}:{key_body}".encode("utf-8")
    secret = settings.LICENSE_HMAC_SECRET.encode("utf-8")
    return hmac.new(secret, message, hashlib.sha256).hexdigest().upper()


def generate_license_key(product_id: str, prefix: str = "PROD") -> Tuple[str, str]:
    """
    Generate a tamper-proof license key in format:
        <PREFIX>-<XXXX>-<XXXX>-<TAG4>
    Returns (license_key, full_hmac_signature).
    """
    norm_prefix = normalize_prefix(prefix)
    seg1 = _random_segment(4)
    seg2 = _random_segment(4)
    key_body = f"{norm_prefix}-{seg1}-{seg2}"

    full_signature = compute_license_hmac(product_id=product_id, key_body=key_body)
    short_tag = full_signature[:4]
    license_key = f"{key_body}-{short_tag}"
    return license_key, full_signature


def verify_license_key_signature(
    license_key: str,
    product_id: str,
    stored_signature: str,
) -> bool:
    """
    Verify both the short tag embedded in the license key and the full
    HMAC-SHA256 signature stored in the database using constant-time comparison.
    """
    parts = license_key.strip().upper().split("-")
    if len(parts) != 4:
        return False

    key_body = "-".join(parts[:3])
    provided_tag = parts[3]

    expected_signature = compute_license_hmac(product_id=product_id, key_body=key_body)
    expected_tag = expected_signature[:4]

    tag_valid = hmac.compare_digest(provided_tag, expected_tag)
    sig_valid = hmac.compare_digest(stored_signature.upper(), expected_signature)
    return tag_valid and sig_valid


def _get_fernet() -> Fernet:
    return Fernet(settings.get_fernet_key())


def encrypt_forensic_payload(payload: Dict[str, Any]) -> str:
    """
    Encrypt forensic buyer/license metadata using Fernet (AES-128-CBC + HMAC-SHA256)
    for embedding invisibly inside PDF metadata fields.
    """
    serialized = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    token = _get_fernet().encrypt(serialized)
    return token.decode("utf-8")


def decrypt_forensic_payload(token: str) -> Dict[str, Any]:
    """Decrypt and verify a forensic metadata token extracted from a PDF."""
    try:
        decrypted = _get_fernet().decrypt(token.encode("utf-8"))
        return json.loads(decrypted.decode("utf-8"))
    except (InvalidToken, json.JSONDecodeError) as exc:
        raise ValueError("Invalid or tampered forensic watermark token.") from exc


# ---------------------------------------------------------------------------
# Layer 2 Steganography Binary Frame (Magic + Version + Payload + 32-bit HMAC)
# ---------------------------------------------------------------------------

_STEGO_MAGIC = b"\xA7\x3D"
_STEGO_MAGIC_BITS = [1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1]
_STEGO_V1_UUID = 0x01
_STEGO_V2_KEY = 0x02


def _stego_hmac_tag(prefix: bytes, payload_bytes: bytes) -> bytes:
    secret = settings.LICENSE_HMAC_SECRET.encode("utf-8")
    return hmac.new(secret, prefix + payload_bytes, hashlib.sha256).digest()[:4]


def _bytes_to_bits(data: bytes) -> List[int]:
    bits: List[int] = []
    for byte in data:
        for shift in range(7, -1, -1):
            bits.append((byte >> shift) & 1)
    return bits


def _bits_to_bytes(bits: Sequence[int]) -> bytes:
    out = bytearray()
    for i in range(0, len(bits) - (len(bits) % 8), 8):
        val = 0
        for b in bits[i : i + 8]:
            val = (val << 1) | (1 if b else 0)
        out.append(val)
    return bytes(out)


def encode_stego_license_bits(
    license_id: Optional[str],
    license_key: str,
) -> List[int]:
    """
    Encode a license identifier into an HMAC-authenticated binary bit sequence
    for Layer 2 invisible PDF steganography.
    - Version 1 (184 bits): 16-byte raw UUID + 4-byte HMAC-SHA256 tag.
    - Version 2 (fallback): length-prefixed UTF-8 license key + 4-byte HMAC-SHA256 tag.
    """
    parsed_uuid: Optional[uuid.UUID] = None
    if license_id:
        try:
            parsed_uuid = uuid.UUID(str(license_id).strip())
        except ValueError:
            parsed_uuid = None

    if parsed_uuid is not None:
        uuid_bytes = parsed_uuid.bytes
        tag = _stego_hmac_tag(b"STEG-V1:", uuid_bytes)
        frame = _STEGO_MAGIC + bytes([_STEGO_V1_UUID]) + uuid_bytes + tag
    else:
        key_bytes = license_key.strip().upper().encode("utf-8")[:64]
        tag = _stego_hmac_tag(b"STEG-V2:", key_bytes)
        frame = _STEGO_MAGIC + bytes([_STEGO_V2_KEY, len(key_bytes)]) + key_bytes + tag

    return _bytes_to_bits(frame)


def decode_stego_license_bits(bits: Sequence[int]) -> Optional[Dict[str, Any]]:
    """
    Scan a recovered bit sequence for an authenticated Layer 2 steganography frame.
    Returns decoded license metadata if magic header and HMAC tag match, else None.
    """
    n = len(bits)
    min_bits = (2 + 1 + 1 + 4) * 8  # shortest possible frame
    if n < min_bits:
        return None

    magic_len = len(_STEGO_MAGIC_BITS)
    for idx in range(0, n - min_bits + 1):
        if list(bits[idx : idx + magic_len]) != _STEGO_MAGIC_BITS:
            continue

        offset = idx + magic_len
        if offset + 8 > n:
            continue
        version = _bits_to_bytes(bits[offset : offset + 8])[0]
        offset += 8

        if version == _STEGO_V1_UUID:
            needed = (16 + 4) * 8
            if offset + needed > n:
                continue
            body = _bits_to_bytes(bits[offset : offset + needed])
            uuid_bytes, tag = body[:16], body[16:20]
            expected_tag = _stego_hmac_tag(b"STEG-V1:", uuid_bytes)
            if hmac.compare_digest(tag, expected_tag):
                return {
                    "version": 1,
                    "license_id": str(uuid.UUID(bytes=uuid_bytes)),
                    "license_key": None,
                }
        elif version == _STEGO_V2_KEY:
            if offset + 8 > n:
                continue
            key_len = _bits_to_bytes(bits[offset : offset + 8])[0]
            offset += 8
            if key_len == 0 or key_len > 64:
                continue
            needed = (key_len + 4) * 8
            if offset + needed > n:
                continue
            body = _bits_to_bytes(bits[offset : offset + needed])
            key_bytes, tag = body[:key_len], body[key_len : key_len + 4]
            expected_tag = _stego_hmac_tag(b"STEG-V2:", key_bytes)
            if hmac.compare_digest(tag, expected_tag):
                return {
                    "version": 2,
                    "license_id": None,
                    "license_key": key_bytes.decode("utf-8", errors="strict"),
                }

    return None
