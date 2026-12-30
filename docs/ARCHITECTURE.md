# TRAFFIC AI — System Architecture

## 1. High-Level Overview

TRAFFIC AI is a modular, multi-platform Intelligent Traffic Surveillance System designed with a clear separation of concerns:

```
┌─────────────────┐     ┌─────────────────┐
│  Expo Mobile    │     │  Web Dashboard  │
│  (iOS/Android)  │     │  (React + Vite) │
└────────┬────────┘     └────────┬────────┘
         │  REST (JWT) + WS      │
         └───────────┬───────────┘
                     ▼
┌─────────────────────────────────────────┐
│         FastAPI Backend (:8000)         │
│  Auth/JWT • RBAC • Audit • Retention    │
│  REST API • WebSocket /ws/events        │
└──────────┬──────────────────┬───────────┘
           │                  │
           ▼                  ▼
┌───────────────────┐  ┌──────────────────┐
│  PostgreSQL DB    │  │  MediaMTX / HLS  │
│  (9 core tables)  │  │  RTSP → HLS/RTC  │
└───────────────────┘  └────────▲─────────┘
                                │ RTSP
┌───────────────────────────────┴─────────┐
│         AI Detection Server             │
│  detector.py (YOLO)                     │
│  tracker.py (ByteTrack)                 │
│  traffic_light.py (HSV + smoothing)     │
│  violation_engine.py (multi-frame FSM)  │
│  plate_ocr.py (OCR + plate regex)       │
│  evidence_recorder.py (ring buffer)     │
│  camera_processor.py (multi-stream)     │
└─────────────────────────────────────────┘
```

## 2. Database Schema (PostgreSQL)

Core tables defined in `backend/db/schema.sql` and `backend/app/db/models.py`:

1. `roles` — RBAC roles (`admin`, `operator`, `reviewer`, `viewer`).
2. `users` — Hashed passwords (bcrypt), role FK, active flag.
3. `cameras` — Location, lat/lng, zone, status (`online`/`offline`/`degraded`), homography calibration matrix & real-world distance metadata for speed estimation, ROI configs for stop line and traffic light.
4. `camera_streams` — Encrypted RTSP source URL (Fernet), transcoded HLS URL, WebRTC URL, codec, resolution, fps.
5. `violations` — Violation code, type, vehicle type, plate text, confidence, camera FK, timestamp, verification status (`pending`, `verified`, `rejected`, `processed`), reviewer notes, `is_mock` flag.
6. `evidence` — Image/video clip storage paths, MIME type, SHA-256 hash, retention expiry timestamp.
7. `vehicle_detections` — Aggregated or per-event vehicle tracking counts, class, speed (nullable when uncalibrated), timestamp.
8. `notifications` — Realtime alerts (`violation`, `camera_offline`, `camera_online`, `ai_error`), severity, read state.
9. `audit_logs` — Immutable security trail (actor, action, resource, IP, details, timestamp).

## 3. AI Violation Rules (Anti-False-Positive Design)

- **Red Light Crossing**: Never concludes a violation from a single frame. Requires:
  1. Validated traffic light ROI state (`red`) stabilized over `N` consecutive frames.
  2. Tracked vehicle ID (`tracker.py`) observed **behind** the stop line polygon before crossing.
  3. Trajectory crossing the stop line while the signal remains `red`.
  4. Saves rolling ring-buffer video evidence + keyframe snapshot and marks status as `pending` for human verification.
- **Speed Estimation**: Strictly requires camera homography/distance calibration (`calibration.is_calibrated = True` and `meters_per_pixel` or homography matrix). Without calibration, speed is returned as `None` (`uncalibrated`), never fabricated from raw pixels/frame.
- **Mock Mode Transparency**: When running without YOLO weights or live RTSP cameras, `MOCK_MODE=true` is explicitly surfaced in API responses (`is_mock: true`, `ai_mode: "mock"`), UI badges, and logs.

## 4. Security Architecture

- Passwords hashed with `bcrypt` (via `passlib` / direct `bcrypt`).
- JWT access tokens (`HS256`) stored in `Expo SecureStore` on mobile and secure client state on web.
- RBAC enforced on every protected endpoint via FastAPI dependencies.
- RTSP URLs containing credentials are encrypted at rest with Fernet symmetric encryption (`RTSP_ENCRYPTION_KEY`) and masked in API responses (`rtsp://***@host/...`).
- Audit logs record login attempts, camera edits, violation verifications, and deletions.
- Retention service supports purging expired evidence and logs according to `DATA_RETENTION_DAYS`.
