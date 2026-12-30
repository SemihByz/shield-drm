import ipaddress
from typing import Optional

from fastapi import Request

from app.core.config import settings


def parse_valid_ip(raw_ip: str) -> Optional[str]:
    """Validate and normalize an IPv4/IPv6 address string."""
    candidate = raw_ip.strip()
    if not candidate:
        return None
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


def get_client_ip(request: Request) -> str:
    """
    Resolve the real client IP address from the request.
    Only trusts X-Forwarded-For when TRUST_PROXY_HEADERS=True to prevent IP spoofing.
    """
    if settings.TRUST_PROXY_HEADERS:
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            first_hop = forwarded_for.split(",")[0].strip()
            valid_forwarded = parse_valid_ip(first_hop)
            if valid_forwarded is not None:
                return valid_forwarded

    if request.client and request.client.host:
        valid_direct = parse_valid_ip(request.client.host)
        return valid_direct if valid_direct is not None else request.client.host

    return "0.0.0.0"
