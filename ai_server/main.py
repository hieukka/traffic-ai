import argparse
from camera_processor import CameraProcessor
from config import AIConfig


def main() -> None:
    parser = argparse.ArgumentParser(description="TRAFFIC AI Detection Server")
    parser.add_argument("--camera-code", default="CAM-Q1-01")
    parser.add_argument("--source", default="mock", help="Video file path, webcam index, RTSP URL, or 'mock'")
    parser.add_argument("--calibrated", action="store_true", help="Enable speed estimation for calibrated cameras")
    args = parser.parse_args()

    cfg = AIConfig()
    processor = CameraProcessor(
        camera_code=args.camera_code,
        source=args.source,
        config=cfg,
        is_calibrated=args.calibrated,
    )
    processor.run()


if __name__ == "__main__":
    main()
