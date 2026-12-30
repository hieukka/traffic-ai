# TRAFFIC AI — Intelligent Traffic Surveillance System

Hệ thống giám sát giao thông thông minh đa nền tảng gồm **Mobile (Expo)**, **Web Dashboard (React + Vite)**, **Backend (FastAPI + PostgreSQL)** và **AI Detection Server (YOLO + OpenCV + ByteTrack + OCR)**.

> **Lưu ý trung thực về chế độ Demo / Mock Mode**: Khi chưa có model YOLO hoặc luồng camera RTSP thực tế, hệ thống chạy với `AI_MOCK_MODE=true` / `SEED_DEMO=true` để phục vụ phát triển và kiểm thử giao diện. Tất cả dữ liệu mô phỏng đều được gắn cờ `is_mock: true` và hiển thị rõ ràng badge **MOCK / DEMO MODE** trên UI, không tuyên bố là kết quả nhận diện AI thực tế.

## Cấu trúc thư mục

```text
traffic-ai/
├── mobile/          # Phase 1: React Native Expo (SDK 52, TypeScript, Expo Router, 5 tabs)
├── web/             # Phase 2: Responsive Smart City Web Dashboard (React + Vite + TS)
├── backend/         # Phase 3 & 4: FastAPI REST + WebSocket /ws/events + PostgreSQL ORM
├── ai_server/       # Phase 5: Module AI độc lập (detector, tracker, traffic_light, violation_engine, plate_ocr, evidence_recorder, camera_processor)
├── docs/            # Tài liệu kiến trúc hệ thống
├── docker-compose.yml
└── .env.example
```

## Chạy nhanh từng thành phần

### 1. Backend (FastAPI)
```bash
cd traffic-ai/backend
cp .env.example .env
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Tài liệu API Swagger: `http://localhost:8000/docs`

### 2. Web Dashboard
```bash
cd traffic-ai/web
cp .env.example .env
npm install
npm run dev
```

### 3. Mobile App (Expo)
```bash
cd traffic-ai/mobile
cp .env.example .env
npm install
npx expo start
```

### 4. AI Detection Server
```bash
cd traffic-ai/ai_server
cp .env.example .env
pip install -r requirements.txt
python main.py --source mock
```
Để chạy với file video hoặc RTSP thực tế:
```bash
AI_MOCK_MODE=false python main.py --source path/to/video.mp4
```

### 5. Docker Compose (PostgreSQL + MediaMTX + Backend + AI + Web)
```bash
cp .env.example .env
docker compose up --build
```
