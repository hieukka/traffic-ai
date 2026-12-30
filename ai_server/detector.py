"""Object detector wrapper supporting Ultralytics YOLO and explicit MOCK_MODE."""
from dataclasses import dataclass
from typing import Any


@dataclass
class Detection:
    bbox: tuple[float, float, float, float]  # x1, y1, x2, y2
    class_name: str
    confidence: float
    is_mock: bool = False


TARGET_CLASSES = {"car", "motorcycle", "bus", "truck", "person", "traffic light", "helmet", "no_helmet"}


class YOLODetector:
    def __init__(self, model_path: str = "yolov8n.pt", conf_threshold: float = 0.45, mock_mode: bool = True) -> None:
        self.model_path = model_path
        self.conf_threshold = conf_threshold
        self.mock_mode = mock_mode
        self._model: Any = None

        if not self.mock_mode:
            from ultralytics import YOLO  # lazy import so mock/tests run without GPU deps

            self._model = YOLO(self.model_path)

    def detect(self, frame: Any) -> list[Detection]:
        if self.mock_mode or self._model is None:
            # Explicit mock mode: returns empty unless driven by synthetic tests.
            return []

        results = self._model.predict(frame, conf=self.conf_threshold, verbose=False)
        detections: list[Detection] = []
        for res in results:
            names = res.names
            for box in res.boxes:
                cls_id = int(box.cls[0].item())
                cls_name = str(names.get(cls_id, cls_id))
                if cls_name not in TARGET_CLASSES:
                    continue
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                conf = float(box.conf[0].item())
                detections.append(Detection((x1, y1, x2, y2), cls_name, conf, is_mock=False))
        return detections
