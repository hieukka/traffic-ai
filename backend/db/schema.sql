-- TRAFFIC AI — PostgreSQL Schema (9 Core Tables)

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(40) UNIQUE NOT NULL,
    description VARCHAR(255) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cameras (
    id SERIAL PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(160) NOT NULL,
    location VARCHAR(255) NOT NULL,
    zone VARCHAR(100) NOT NULL DEFAULT 'Trung tâm',
    latitude DOUBLE PRECISION NOT NULL DEFAULT 10.7769,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 106.7009,
    status VARCHAR(24) NOT NULL DEFAULT 'online',
    is_calibrated BOOLEAN NOT NULL DEFAULT FALSE,
    meters_per_pixel DOUBLE PRECISION,
    homography_json TEXT,
    stop_line_roi_json TEXT,
    traffic_light_roi_json TEXT,
    ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_mock BOOLEAN NOT NULL DEFAULT FALSE,
    last_heartbeat TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS camera_streams (
    id SERIAL PRIMARY KEY,
    camera_id INTEGER UNIQUE NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
    protocol VARCHAR(20) NOT NULL DEFAULT 'rtsp',
    encrypted_source_url TEXT NOT NULL,
    hls_url TEXT,
    webrtc_url TEXT,
    codec VARCHAR(24) NOT NULL DEFAULT 'H264',
    resolution VARCHAR(24) NOT NULL DEFAULT '1920x1080',
    fps INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS violations (
    id SERIAL PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,
    license_plate VARCHAR(32) NOT NULL,
    vehicle_type VARCHAR(40) NOT NULL,
    violation_type VARCHAR(40) NOT NULL,
    camera_id INTEGER NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    speed_kmh DOUBLE PRECISION,
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    review_notes TEXT,
    reviewed_by INTEGER REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    requires_manual_check BOOLEAN NOT NULL DEFAULT TRUE,
    is_mock BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS evidence (
    id SERIAL PRIMARY KEY,
    violation_id INTEGER NOT NULL REFERENCES violations(id) ON DELETE CASCADE,
    kind VARCHAR(16) NOT NULL,
    storage_path TEXT NOT NULL,
    mime_type VARCHAR(64) NOT NULL DEFAULT 'image/jpeg',
    sha256_hash VARCHAR(64),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicle_detections (
    id SERIAL PRIMARY KEY,
    camera_id INTEGER NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
    track_id INTEGER,
    vehicle_class VARCHAR(40) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    speed_kmh DOUBLE PRECISION,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_mock BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(40) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'info',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    is_mock BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    actor_id INTEGER REFERENCES users(id),
    actor_email VARCHAR(255),
    action VARCHAR(80) NOT NULL,
    resource VARCHAR(120) NOT NULL,
    details TEXT,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_violations_status ON violations(status);
CREATE INDEX IF NOT EXISTS idx_violations_timestamp ON violations(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_violations_plate ON violations(license_plate);
CREATE INDEX IF NOT EXISTS idx_detections_camera_time ON vehicle_detections(camera_id, detected_at DESC);
