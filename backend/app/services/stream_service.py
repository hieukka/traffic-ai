from app.core.config import get_settings


def build_hls_url(camera_code: str) -> str:
    """Return HLS transcoding URL served by MediaMTX / FFmpeg gateway."""
    settings = get_settings()
    slug = camera_code.lower().replace(" ", "-")
    return f"{settings.HLS_BASE_URL.rstrip('/')}/{slug}/index.m3u8"


def build_webrtc_url(camera_code: str) -> str:
    """Return WebRTC WHEP playback URL served by MediaMTX."""
    settings = get_settings()
    slug = camera_code.lower().replace(" ", "-")
    return f"{settings.WEBRTC_BASE_URL.rstrip('/')}/{slug}/whep"
