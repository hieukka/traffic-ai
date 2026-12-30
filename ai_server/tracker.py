"""ByteTrack-compatible multi-object tracker using IoU matching and track history."""
from dataclasses import dataclass, field
from detector import Detection


def compute_iou(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    iw, ih = max(0.0, ix2 - ix1), max(0.0, iy2 - iy1)
    inter = iw * ih
    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - inter
    return inter / union if union > 0 else 0.0


@dataclass
class Track:
    track_id: int
    class_name: str
    bbox: tuple[float, float, float, float]
    confidence: float
    history: list[tuple[float, float, float]] = field(default_factory=list)  # (cx, cy, timestamp)
    missed_frames: int = 0

    @property
    def center(self) -> tuple[float, float]:
        x1, y1, x2, y2 = self.bbox
        return ((x1 + x2) / 2.0, (y1 + y2) / 2.0)


class ByteTracker:
    def __init__(self, iou_threshold: float = 0.25, max_missed: int = 15) -> None:
        self.iou_threshold = iou_threshold
        self.max_missed = max_missed
        self._next_id = 1
        self._tracks: dict[int, Track] = {}

    def update(self, detections: list[Detection], timestamp: float) -> list[Track]:
        matched_tracks: set[int] = set()
        matched_dets: set[int] = set()

        for det_idx, det in enumerate(detections):
            best_tid = None
            best_iou = self.iou_threshold
            for tid, track in self._tracks.items():
                if tid in matched_tracks or track.class_name != det.class_name:
                    continue
                iou = compute_iou(track.bbox, det.bbox)
                if iou >= best_iou:
                    best_iou = iou
                    best_tid = tid

            if best_tid is not None:
                t = self._tracks[best_tid]
                t.bbox = det.bbox
                t.confidence = det.confidence
                t.missed_frames = 0
                cx, cy = t.center
                t.history.append((cx, cy, timestamp))
                if len(t.history) > 60:
                    t.history.pop(0)
                matched_tracks.add(best_tid)
                matched_dets.add(det_idx)

        for det_idx, det in enumerate(detections):
            if det_idx in matched_dets:
                continue
            tid = self._next_id
            self._next_id += 1
            t = Track(tid, det.class_name, det.bbox, det.confidence)
            cx, cy = t.center
            t.history.append((cx, cy, timestamp))
            self._tracks[tid] = t
            matched_tracks.add(tid)

        stale = []
        for tid, track in self._tracks.items():
            if tid not in matched_tracks:
                track.missed_frames += 1
                if track.missed_frames > self.max_missed:
                    stale.append(tid)
        for tid in stale:
            del self._tracks[tid]

        return list(self._tracks.values())
