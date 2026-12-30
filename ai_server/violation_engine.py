"""Multi-frame violation detection engine.

Key guarantees:
1. Red light crossing NEVER concludes from a single frame; requires stabilized
   red signal + tracked vehicle crossing from behind the stop line to past it.
2. Speed estimation STRICTLY requires camera calibration (`is_calibrated=True`
   and `meters_per_pixel`). Without calibration, speed is always `None`.
"""
from dataclasses import dataclass
import math

from tracker import Track
from traffic_light import LightState


@dataclass
class CameraCalibration:
    is_calibrated: bool = False
    meters_per_pixel: float | None = None


@dataclass
class ViolationCandidate:
    track_id: int
    vehicle_type: str
    violation_type: str
    confidence: float
    speed_kmh: float | None
    requires_manual_check: bool = True


class ViolationEngine:
    def __init__(
        self,
        stop_line_y: float = 400.0,
        travel_direction: str = "down",  # "down" means y increases across stop line
        allowed_direction_sign: int = 1,
        calibration: CameraCalibration | None = None,
        speed_limit_kmh: float = 60.0,
    ) -> None:
        self.stop_line_y = stop_line_y
        self.travel_direction = travel_direction
        self.allowed_direction_sign = allowed_direction_sign
        self.calibration = calibration or CameraCalibration()
        self.speed_limit_kmh = speed_limit_kmh
        self._reported: set[tuple[int, str]] = set()

    def estimate_speed_kmh(self, track: Track) -> float | None:
        """Compute speed only when the camera is explicitly calibrated."""
        if not self.calibration.is_calibrated or not self.calibration.meters_per_pixel:
            return None
        if len(track.history) < 2:
            return None
        x1, y1, t1 = track.history[0]
        x2, y2, t2 = track.history[-1]
        dt = t2 - t1
        if dt <= 0.1:
            return None
        dist_px = math.hypot(x2 - x1, y2 - y1)
        dist_m = dist_px * self.calibration.meters_per_pixel
        return round((dist_m / dt) * 3.6, 2)

    def _crossed_stop_line(self, track: Track) -> bool:
        if len(track.history) < 2:
            return False
        prev_y = track.history[0][1]
        curr_y = track.history[-1][1]
        if self.travel_direction == "down":
            return prev_y < self.stop_line_y <= curr_y
        return prev_y > self.stop_line_y >= curr_y

    def evaluate(
        self,
        tracks: list[Track],
        light_state: LightState,
        helmetless_track_ids: set[int] | None = None,
        wrong_lane_track_ids: set[int] | None = None,
    ) -> list[ViolationCandidate]:
        candidates: list[ViolationCandidate] = []
        helmetless = helmetless_track_ids or set()
        wrong_lane = wrong_lane_track_ids or set()

        for track in tracks:
            if track.class_name not in ("car", "motorcycle", "bus", "truck"):
                continue

            speed = self.estimate_speed_kmh(track)

            # 1. Red light crossing (multi-frame verified)
            if light_state == "red" and self._crossed_stop_line(track):
                key = (track.track_id, "red_light")
                if key not in self._reported:
                    self._reported.add(key)
                    candidates.append(
                        ViolationCandidate(
                            track_id=track.track_id,
                            vehicle_type=track.class_name,
                            violation_type="red_light",
                            confidence=track.confidence,
                            speed_kmh=speed,
                            requires_manual_check=True,
                        )
                    )

            # 2. Stop line crossing when signal is yellow/red edge
            elif light_state == "yellow" and self._crossed_stop_line(track):
                key = (track.track_id, "stop_line")
                if key not in self._reported:
                    self._reported.add(key)
                    candidates.append(
                        ViolationCandidate(
                            track_id=track.track_id,
                            vehicle_type=track.class_name,
                            violation_type="stop_line",
                            confidence=track.confidence,
                            speed_kmh=speed,
                            requires_manual_check=True,
                        )
                    )

            # 3. Wrong-way movement
            if len(track.history) >= 3:
                dy = track.history[-1][1] - track.history[0][1]
                if abs(dy) > 35 and (dy * self.allowed_direction_sign) < 0:
                    key = (track.track_id, "wrong_way")
                    if key not in self._reported:
                        self._reported.add(key)
                        candidates.append(
                            ViolationCandidate(
                                track_id=track.track_id,
                                vehicle_type=track.class_name,
                                violation_type="wrong_way",
                                confidence=track.confidence,
                                speed_kmh=speed,
                                requires_manual_check=True,
                            )
                        )

            # 4. Wrong lane
            if track.track_id in wrong_lane:
                key = (track.track_id, "wrong_lane")
                if key not in self._reported:
                    self._reported.add(key)
                    candidates.append(
                        ViolationCandidate(
                            track_id=track.track_id,
                            vehicle_type=track.class_name,
                            violation_type="wrong_lane",
                            confidence=track.confidence,
                            speed_kmh=speed,
                            requires_manual_check=True,
                        )
                    )

            # 5. Helmet detection (motorcycles only)
            if track.class_name == "motorcycle" and track.track_id in helmetless:
                key = (track.track_id, "no_helmet")
                if key not in self._reported:
                    self._reported.add(key)
                    candidates.append(
                        ViolationCandidate(
                            track_id=track.track_id,
                            vehicle_type=track.class_name,
                            violation_type="no_helmet",
                            confidence=track.confidence,
                            speed_kmh=speed,
                            requires_manual_check=True,
                        )
                    )

            # 6. Speeding (ONLY if calibrated)
            if speed is not None and speed > self.speed_limit_kmh:
                key = (track.track_id, "speeding")
                if key not in self._reported:
                    self._reported.add(key)
                    candidates.append(
                        ViolationCandidate(
                            track_id=track.track_id,
                            vehicle_type=track.class_name,
                            violation_type="speeding",
                            confidence=track.confidence,
                            speed_kmh=speed,
                            requires_manual_check=True,
                        )
                    )

        return candidates
