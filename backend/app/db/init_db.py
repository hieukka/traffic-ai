from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import encrypt_rtsp_url, hash_password
from app.db.models import (
    Camera,
    CameraStream,
    Evidence,
    Notification,
    Role,
    User,
    VehicleDetection,
    Violation,
)
from app.db.session import Base, engine
from app.services.stream_service import build_hls_url, build_webrtc_url


def init_database(db: Session) -> None:
    Base.metadata.create_all(bind=engine)
    settings = get_settings()

    role_defs = [
        ("admin", "Full system administration"),
        ("operator", "Camera management and violation review"),
        ("reviewer", "Violation verification and evidence review"),
        ("viewer", "Read-only monitoring access"),
    ]
    roles: dict[str, Role] = {}
    for name, desc in role_defs:
        role = db.query(Role).filter(Role.name == name).first()
        if not role:
            role = Role(name=name, description=desc)
            db.add(role)
            db.flush()
        roles[name] = role

    if not settings.SEED_DEMO:
        db.commit()
        return

    demo_users = [
        ("admin@traffic.ai", "System Administrator", "Admin@12345", "admin"),
        ("reviewer@traffic.ai", "Traffic Reviewer", "Review@12345", "reviewer"),
        ("viewer@traffic.ai", "Control Viewer", "View@12345", "viewer"),
    ]
    for email, full_name, password, role_name in demo_users:
        if not db.query(User).filter(User.email == email).first():
            db.add(
                User(
                    email=email,
                    full_name=full_name,
                    hashed_password=hash_password(password),
                    role_id=roles[role_name].id,
                    is_active=True,
                )
            )
    db.flush()

    now = datetime.now(timezone.utc)
    if db.query(Camera).count() == 0:
        cam_specs = [
            ("CAM-Q1-01", "Ngã tư Nguyễn Huệ - Lê Lợi", "Nguyễn Huệ, Quận 1", "Quận 1", 10.7738, 106.7034, "online", True, 0.045),
            ("CAM-Q1-02", "Giao lộ Pasteur - Điện Biên Phủ", "Pasteur, Quận 1", "Quận 1", 10.7834, 106.6951, "online", False, None),
            ("CAM-Q3-01", "Vòng xoay Công Trường Dân Chủ", "CMT8, Quận 3", "Quận 3", 10.7795, 106.6788, "online", False, None),
            ("CAM-BT-01", "Ngã tư Hàng Xanh", "Xô Viết Nghệ Tĩnh, Bình Thạnh", "Bình Thạnh", 10.8015, 106.7115, "offline", False, None),
        ]
        created_cams: list[Camera] = []
        for code, name, loc, zone, lat, lng, status, calibrated, mpp in cam_specs:
            cam = Camera(
                code=code,
                name=name,
                location=loc,
                zone=zone,
                latitude=lat,
                longitude=lng,
                status=status,
                is_calibrated=calibrated,
                meters_per_pixel=mpp,
                ai_enabled=True,
                is_mock=True,
                last_heartbeat=now if status == "online" else now - timedelta(minutes=25),
            )
            db.add(cam)
            db.flush()
            db.add(
                CameraStream(
                    camera_id=cam.id,
                    protocol="rtsp",
                    encrypted_source_url=encrypt_rtsp_url(f"rtsp://demo:secret@10.0.0.{cam.id + 10}:554/stream1"),
                    hls_url=build_hls_url(code),
                    webrtc_url=build_webrtc_url(code),
                    codec="H264",
                    resolution="1920x1080",
                    fps=25,
                )
            )
            created_cams.append(cam)

        # Clearly flagged mock violations for UI development only.
        mock_violations = [
            ("VIO-MOCK-1001", "51F-829.41", "car", "red_light", created_cams[0], 0.94, None, "pending", 18),
            ("VIO-MOCK-1002", "59X3-412.08", "motorcycle", "no_helmet", created_cams[1], 0.89, None, "pending", 42),
            ("VIO-MOCK-1003", "51H-204.55", "car", "wrong_lane", created_cams[2], 0.86, None, "verified", 85),
            ("VIO-MOCK-1004", "59D1-778.19", "motorcycle", "stop_line", created_cams[0], 0.83, None, "processed", 120),
            ("VIO-MOCK-1005", "51G-990.12", "car", "speeding", created_cams[0], 0.91, 68.5, "rejected", 160),
        ]
        for vcode, plate, vtype, violation_type, cam, conf, speed, vstatus, mins_ago in mock_violations:
            v = Violation(
                code=vcode,
                license_plate=plate,
                vehicle_type=vtype,
                violation_type=violation_type,
                camera_id=cam.id,
                timestamp=now - timedelta(minutes=mins_ago),
                confidence=conf,
                speed_kmh=speed,
                status=vstatus,
                requires_manual_check=True,
                is_mock=True,
            )
            db.add(v)
            db.flush()
            expires = now + timedelta(days=settings.DATA_RETENTION_DAYS)
            db.add(
                Evidence(
                    violation_id=v.id,
                    kind="image",
                    storage_path=f"/mock-evidence/{vcode}.jpg",
                    mime_type="image/jpeg",
                    expires_at=expires,
                )
            )
            db.add(
                Evidence(
                    violation_id=v.id,
                    kind="video",
                    storage_path=f"/mock-evidence/{vcode}.mp4",
                    mime_type="video/mp4",
                    expires_at=expires,
                )
            )

        # Mock vehicle detections across recent hours.
        for hours_back, count in [(7, 4), (6, 7), (5, 9), (4, 6), (3, 10), (2, 12), (1, 8), (0, 5)]:
            for idx in range(count):
                db.add(
                    VehicleDetection(
                        camera_id=created_cams[idx % 3].id,
                        track_id=100 + hours_back * 20 + idx,
                        vehicle_class="car" if idx % 3 == 0 else "motorcycle",
                        confidence=0.87,
                        speed_kmh=None,
                        detected_at=now - timedelta(hours=hours_back, minutes=idx * 3),
                        is_mock=True,
                    )
                )

        db.add(
            Notification(
                event_type="camera_offline",
                title="[MOCK] Camera mất kết nối",
                message="CAM-BT-01 (Ngã tư Hàng Xanh) không phản hồi heartbeat.",
                severity="warning",
                is_mock=True,
            )
        )
        db.add(
            Notification(
                event_type="violation_created",
                title="[MOCK] Vi phạm vượt đèn đỏ cần xác minh",
                message="Phát hiện mô phỏng 51F-829.41 vượt đèn đỏ tại Ngã tư Nguyễn Huệ - Lê Lợi.",
                severity="critical",
                is_mock=True,
            )
        )

    db.commit()
