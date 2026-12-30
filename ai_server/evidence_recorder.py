"""Rolling ring-buffer evidence recorder for image snapshots and video clips."""
from collections import deque
from pathlib import Path
from typing import Any
import uuid


class EvidenceRecorder:
    def __init__(self, output_dir: str = "./evidence_output", buffer_frames: int = 90) -> None:
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self._buffer: deque[Any] = deque(maxlen=buffer_frames)

    def push_frame(self, frame: Any) -> None:
        if frame is not None:
            self._buffer.append(frame)

    def save_evidence(self, camera_code: str, fps: int = 15, mock_mode: bool = True) -> dict[str, str]:
        tag = f"{camera_code}_{uuid.uuid4().hex[:8]}"
        img_path = str(self.output_dir / f"{tag}.jpg")
        vid_path = str(self.output_dir / f"{tag}.mp4")

        if mock_mode or not self._buffer:
            return {"image_path": f"/mock-evidence/{tag}.jpg", "video_path": f"/mock-evidence/{tag}.mp4"}

        import cv2

        latest = self._buffer[-1]
        cv2.imwrite(img_path, latest)
        h, w = latest.shape[:2]
        writer = cv2.VideoWriter(vid_path, cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
        for frame in self._buffer:
            writer.write(frame)
        writer.release()
        return {"image_path": img_path, "video_path": vid_path}
