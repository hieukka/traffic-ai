"""Vietnamese license plate OCR reader with regex validation."""
import re
from typing import Any

VN_PLATE_PATTERN = re.compile(r"^[0-9]{2}[A-Z]{1,2}[0-9]?-?[0-9]{4,5}$|^[0-9]{2}[A-Z]{1,2}[0-9]?-[0-9]{3}\.[0-9]{2}$")


class PlateOCR:
    def __init__(self, mock_mode: bool = True) -> None:
        self.mock_mode = mock_mode
        self._reader: Any = None
        if not self.mock_mode:
            import easyocr

            self._reader = easyocr.Reader(["en"], gpu=False)

    def normalize(self, text: str) -> str:
        return re.sub(r"[^A-Z0-9\-.]", "", text.upper().strip())

    def is_valid_plate(self, text: str) -> bool:
        return bool(VN_PLATE_PATTERN.match(self.normalize(text)))

    def read_plate(self, plate_crop: Any) -> tuple[str | None, float]:
        if self.mock_mode or self._reader is None or plate_crop is None:
            return ("UNKNOWN", 0.0)

        results = self._reader.readtext(plate_crop)
        if not results:
            return (None, 0.0)
        best_text, best_conf = max(((r[1], float(r[2])) for r in results), key=lambda x: x[1])
        cleaned = self.normalize(best_text)
        return (cleaned, best_conf)
