"""Multi-camera stream processor supporting video file, webcam, RTSP, and mock mode."""
import time
import httpx

from config import AIConfig
from detector import YOLODetector
from evidence_recorder import EvidenceRecorder
from plate_ocr import PlateOCR
from tracker import ByteTracker
from traffic_light import TrafficLightMonitor
from violation_engine import CameraCalibration, ViolationEngine


class CameraProcessor:
    def __init__(self, camera_code: str, source: str, config: AIConfig, is_calibrated: bool = False) -> None:
        self.camera_code = camera_code
        self.source = source
        self.config = config
        self.detector = YOLODetector(
            model_path=config.YOLO_MODEL_PATH,
            conf_threshold=config.DETECTION_CONF_THRESHOLD,
            mock_mode=config.AI_MOCK_MODE,
        )
        self.tracker = ByteTracker()
        self.light_monitor = TrafficLightMonitor(stable_frames=config.RED_LIGHT_STABLE_FRAMES)
        self.engine = ViolationEngine(
            calibration=CameraCalibration(is_calibrated=is_calibrated),
            speed_limit_kmh=config.SPEED_LIMIT_KMH,
        )
        self.ocr = PlateOCR(mock_mode=config.AI_MOCK_MODE)
        self.recorder = EvidenceRecorder(output_dir=config.EVIDENCE_DIR)

    def report_violation(self, plate: str, vehicle_type: str, violation_type: str, confidence: float, speed_kmh: float | None, evidence: dict[str, str]) -> None:
        payload = {
            "camera_code": self.camera_code,
            "license_plate": plate,
            "vehicle_type": vehicle_type,
            "violation_type": violation_type,
            "confidence": confidence,
            "speed_kmh": speed_kmh,
            "evidence_image_path": evidence.get("image_path"),
            "evidence_video_path": evidence.get("video_path"),
            "is_mock": self.config.AI_MOCK_MODE,
        }
        try:
            httpx.post(
                f"{self.config.BACKEND_URL.rstrip('/')}/api/internal/events/violation",
                json=payload,
                headers={"X-Internal-Token": self.config.AI_INTERNAL_TOKEN},
                timeout=5.0,
            )
        except Exception as exc:
            print(f"[AI] Failed to report violation to backend: {exc}")

    def run(self, max_frames: int | None = None) -> None:
        if self.config.AI_MOCK_MODE or self.source == "mock":
            print(f"[AI][MOCK_MODE] CameraProcessor running in explicit MOCK mode for {self.camera_code}")
            print("[AI][MOCK_MODE] No real video inference is being performed.")
            return

        import cv2

        src = int(self.source) if self.source.isdigit() else self.source
        cap = cv2.VideoCapture(src)
        if not cap.isOpened():
            raise RuntimeError(f"Unable to open camera source: {self.source}")

        frame_idx = 0
        try:
            while cap.isOpened():
                ok, frame = cap.read()
                if not ok:
                    break
                frame_idx += 1
                self.recorder.push_frame(frame)
                detections = self.detector.detect(frame)
                tracks = self.tracker.update(detections, timestamp=time.time())
                light_state = self.light_monitor.classify_frame(frame)
                violations = self.engine.evaluate(tracks, light_state)
                for candidate in violations:
                    evidence = self.recorder.save_evidence(self.camera_code, mock_mode=False)
                    self.report_violation(
                        plate="UNKNOWN",
                        vehicle_type=candidate.vehicle_type,
                        violation_type=candidate.violation_type,
                        confidence=candidate.confidence,
                        speed_kmh=candidate.speed_kmh,
                        evidence=evidence,
                    )
                if max_frames and frame_idx >= max_frames:
                    break
        finally:
            cap.release()
