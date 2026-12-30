export type UserRole = 'admin' | 'operator' | 'reviewer' | 'viewer';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export type CameraStatus = 'online' | 'offline' | 'degraded';

export interface CameraStream {
  id: number;
  protocol: 'rtsp' | 'http' | 'hls' | 'webrtc';
  masked_source_url: string;
  hls_url: string | null;
  webrtc_url: string | null;
  codec: string;
  resolution: string;
  fps: number;
}

export interface Camera {
  id: number;
  code: string;
  name: string;
  location: string;
  zone: string;
  latitude: number;
  longitude: number;
  status: CameraStatus;
  is_calibrated: boolean;
  meters_per_pixel: number | null;
  ai_enabled: boolean;
  is_mock: boolean;
  last_heartbeat: string | null;
  stream: CameraStream | null;
}

export interface CameraPayload {
  code: string;
  name: string;
  location: string;
  zone: string;
  latitude: number;
  longitude: number;
  rtsp_url: string;
  ai_enabled?: boolean;
  is_calibrated?: boolean;
  meters_per_pixel?: number | null;
}

export type ViolationStatus = 'pending' | 'verified' | 'rejected' | 'processed';

export type ViolationType =
  | 'red_light'
  | 'wrong_lane'
  | 'wrong_way'
  | 'stop_line'
  | 'no_helmet'
  | 'speeding';

export interface EvidenceItem {
  id: number;
  kind: 'image' | 'video';
  storage_path: string;
  mime_type: string;
  sha256_hash: string | null;
  expires_at: string | null;
}

export interface Violation {
  id: number;
  code: string;
  license_plate: string;
  vehicle_type: string;
  violation_type: ViolationType;
  camera_id: number;
  camera_name: string;
  location: string;
  timestamp: string;
  confidence: number;
  speed_kmh: number | null;
  status: ViolationStatus;
  review_notes: string | null;
  requires_manual_check: boolean;
  is_mock: boolean;
  evidence: EvidenceItem[];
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

export interface RealtimeEvent {
  type:
    | 'violation_created'
    | 'violation_updated'
    | 'camera_offline'
    | 'camera_online'
    | 'ai_error'
    | 'heartbeat';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  payload?: Record<string, unknown>;
  timestamp: string;
  is_mock?: boolean;
}
