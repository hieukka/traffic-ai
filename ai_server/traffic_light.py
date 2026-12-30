"""Traffic light ROI classifier with temporal smoothing to avoid single-frame flicker."""
from collections import deque
from typing import Any, Literal

LightState = Literal["red", "yellow", "green", "unknown"]


class TrafficLightMonitor:
    def __init__(self, roi: tuple[int, int, int, int] | None = None, stable_frames: int = 4) -> None:
        self.roi = roi  # (x1, y1, x2, y2)
        self.stable_frames = max(2, stable_frames)
        self._window: deque[LightState] = deque(maxlen=self.stable_frames)

    def classify_frame(self, frame: Any) -> LightState:
        """Classify traffic light color inside ROI using HSV ratios."""
        if frame is None or self.roi is None:
            return self.push_observation("unknown")

        import cv2
        import numpy as np

        x1, y1, x2, y2 = self.roi
        crop = frame[y1:y2, x1:x2]
        if crop.size == 0:
            return self.push_observation("unknown")

        hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
        red_mask = cv2.inRange(hsv, np.array([0, 120, 120]), np.array([10, 255, 255])) | cv2.inRange(
            hsv, np.array([165, 120, 120]), np.array([180, 255, 255])
        )
        yellow_mask = cv2.inRange(hsv, np.array([18, 120, 120]), np.array([35, 255, 255]))
        green_mask = cv2.inRange(hsv, np.array([45, 90, 90]), np.array([95, 255, 255]))

        counts: dict[LightState, int] = {
            "red": int(cv2.countNonZero(red_mask)),
            "yellow": int(cv2.countNonZero(yellow_mask)),
            "green": int(cv2.countNonZero(green_mask)),
        }
        best_state: LightState = max(counts, key=lambda k: counts[k])
        if counts[best_state] < 25:
            best_state = "unknown"
        return self.push_observation(best_state)

    def push_observation(self, state: LightState) -> LightState:
        self._window.append(state)
        if len(self._window) < self.stable_frames:
            return "unknown"
        if all(s == state for s in self._window):
            return state
        return "unknown"
