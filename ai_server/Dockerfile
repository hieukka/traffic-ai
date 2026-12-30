FROM python:3.12-slim

WORKDIR /app
COPY config.py detector.py tracker.py traffic_light.py violation_engine.py plate_ocr.py evidence_recorder.py camera_processor.py main.py ./
RUN pip install --no-cache-dir numpy httpx pydantic-settings

ENV AI_MOCK_MODE=true
CMD ["python", "main.py", "--source", "mock"]
