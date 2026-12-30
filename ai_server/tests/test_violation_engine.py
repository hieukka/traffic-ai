import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from detector import Detection  # noqa: E402
from plate_ocr import PlateOCR  # noqa: E402
from tracker import ByteTracker  # noqa: E402
from traffic_light import TrafficLightMonitor  # noqa: E402
from violation_engine import CameraCalibration, ViolationEngine  # noqa: E402


def test_red_light_requires_stabilized_signal_and_crossing() -> None:
    monitor = TrafficLightMonitor(stable_frames=3)
    assert monitor.push_observation("red") == "unknown"
    assert monitor.push_observation("red") == "unknown"
    assert monitor.push_observation("red") == "red"

    tracker = ByteTracker()
    engine = ViolationEngine(stop_line_y=400.0, travel_direction="down")

    # Frame 1: behind stop line (center y=350)
    tracks = tracker.update([Detection((100, 320, 160, 380), "car", 0.92)], timestamp=1.0)
    assert engine.evaluate(tracks, "red") == []

    # Frame 2: approaching stop line (center y=380, high IoU with Frame 1)
    tracks = tracker.update([Detection((100, 350, 160, 410), "car", 0.93)], timestamp=1.2)
    assert engine.evaluate(tracks, "red") == []

    # Frame 3: crossed stop line while red (center y=410, high IoU with Frame 2)
    tracks = tracker.update([Detection((100, 380, 160, 440), "car", 0.93)], timestamp=1.4)
    violations = engine.evaluate(tracks, "red")
    assert len(violations) == 1
    assert violations[0].violation_type == "red_light"
    assert violations[0].requires_manual_check is True
    assert violations[0].speed_kmh is None  # uncalibrated camera must not fabricate speed


def test_calibrated_speed_estimation() -> None:
    tracker = ByteTracker()
    engine = ViolationEngine(
        stop_line_y=900.0,
        calibration=CameraCalibration(is_calibrated=True, meters_per_pixel=0.1),
        speed_limit_kmh=50.0,
    )
    # 10 overlapping frames moving 20 px per 0.1s -> 200 px in 1.0s -> 20 m/s = 72 km/h
    tracks = []
    for step in range(11):
        y1 = 100 + step * 20
        tracks = tracker.update(
            [Detection((0, y1, 50, y1 + 50), "car", 0.95)],
            timestamp=step * 0.1,
        )
    speed = engine.estimate_speed_kmh(tracks[0])
    assert speed == 72.0
    violations = engine.evaluate(tracks, "green")
    assert any(v.violation_type == "speeding" for v in violations)


def test_plate_ocr_validation() -> None:
    ocr = PlateOCR(mock_mode=True)
    assert ocr.is_valid_plate("51F-829.41")
    assert ocr.is_valid_plate("59X3-41208")
    assert not ocr.is_valid_plate("INVALID")
