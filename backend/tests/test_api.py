import os
import sys
from pathlib import Path

# Ensure backend package is importable and use isolated SQLite test DB.
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["DATABASE_URL"] = f"sqlite:///{ROOT / 'test_traffic_ai.db'}"
os.environ["SEED_DEMO"] = "true"
os.environ["AI_MOCK_MODE"] = "true"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_full_api_flow() -> None:
    db_file = ROOT / "test_traffic_ai.db"
    if db_file.exists():
        db_file.unlink()

    with TestClient(app) as client:
        # Health
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["ai_mode"] == "mock"

        # Unauthenticated denied
        assert client.get("/api/dashboard").status_code == 401

        # Admin login
        admin_token = _login(client, "admin@traffic.ai", "Admin@12345")
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # Dashboard
        dash = client.get("/api/dashboard", headers=admin_headers)
        assert dash.status_code == 200
        d = dash.json()
        assert d["total_cameras"] >= 4
        assert d["ai_mode"] == "mock"

        # Cameras list & RTSP credential masking
        cams = client.get("/api/cameras", headers=admin_headers)
        assert cams.status_code == 200
        assert "secret@" not in cams.text
        assert "***:***" in cams.text

        # Create camera
        created = client.post(
            "/api/cameras",
            headers=admin_headers,
            json={
                "code": "CAM-TEST-99",
                "name": "Test Intersection",
                "location": "Test Street",
                "zone": "Test Zone",
                "latitude": 10.77,
                "longitude": 106.70,
                "rtsp_url": "rtsp://admin:supersecret@192.168.1.99:554/stream",
            },
        )
        assert created.status_code == 201, created.text
        cam_id = created.json()["id"]
        assert "supersecret" not in created.text

        # Violations list & verify
        viols = client.get("/api/violations", headers=admin_headers)
        assert viols.status_code == 200
        first_id = viols.json()[0]["id"]
        verified = client.patch(
            f"/api/violations/{first_id}/verify",
            headers=admin_headers,
            json={"status": "verified", "review_notes": "Checked video clip"},
        )
        assert verified.status_code == 200
        assert verified.json()["status"] == "verified"

        # RBAC: viewer cannot create camera or verify violation
        viewer_token = _login(client, "viewer@traffic.ai", "View@12345")
        viewer_headers = {"Authorization": f"Bearer {viewer_token}"}
        assert (
            client.patch(
                f"/api/violations/{first_id}/verify",
                headers=viewer_headers,
                json={"status": "rejected"},
            ).status_code
            == 403
        )
        assert client.delete(f"/api/cameras/{cam_id}", headers=viewer_headers).status_code == 403

        # Analytics
        ana = client.get("/api/analytics?days=7", headers=admin_headers)
        assert ana.status_code == 200
        assert "by_zone" in ana.json()

        # Admin delete camera
        assert client.delete(f"/api/cameras/{cam_id}", headers=admin_headers).status_code == 204

    if db_file.exists():
        db_file.unlink()
