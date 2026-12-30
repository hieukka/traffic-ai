export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'operator' | 'reviewer' | 'viewer';
  is_active: boolean;
}

export interface Camera {
  id: number;
  code: string;
  name: string;
  location: string;
  zone: string;
  latitude: number;
  longitude: number;
  status: 'online' | 'offline' | 'degraded';
  is_calibrated: boolean;
  ai_enabled: boolean;
  is_mock: boolean;
  stream: {
    hls_url: string | null;
    webrtc_url: string | null;
    masked_source_url: string;
    codec: string;
    resolution: string;
    fps: number;
  } | null;
}

export interface Violation {
  id: number;
  code: string;
  license_plate: string;
  vehicle_type: string;
  violation_type: string;
  camera_id: number;
  camera_name: string;
  location: string;
  timestamp: string;
  confidence: number;
  speed_kmh: number | null;
  status: 'pending' | 'verified' | 'rejected' | 'processed';
  review_notes: string | null;
  is_mock: boolean;
  evidence: { id: number; kind: string; storage_path: string }[];
}

export interface DashboardSummary {
  total_cameras: number;
  online_cameras: number;
  offline_cameras: number;
  vehicles_detected_today: number;
  violations_today: number;
  pending_violations: number;
  ai_mode: 'mock' | 'live';
  violations_by_type: { label: string; count: number }[];
  traffic_volume_series: { hour: string; count: number }[];
  recent_ai_activities: {
    id: string;
    message: string;
    severity: 'info' | 'warning' | 'critical';
    timestamp: string;
    is_mock: boolean;
  }[];
  recent_events: Violation[];
}

export interface AnalyticsResponse {
  period_days: number;
  total_violations: number;
  by_status: Record<string, number>;
  by_zone: { zone: string; count: number; online_cameras: number; total_cameras: number }[];
  by_hour: { hour: string; violations: number; vehicles: number }[];
  ai_mode: 'mock' | 'live';
}

export interface UploadedVideo {
  id: string;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  camera_code: string;
  notes: string;
  uploaded_by: string;
  uploaded_at: string;
  status: string;
  is_mock: boolean;
  stream_url: string;
  message: string;
}
