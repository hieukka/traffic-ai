import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera as CameraIcon,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { API_BASE_URL, apiFetch, tokenStore, WS_URL } from './services/api';
import type {
  AnalyticsResponse,
  Camera,
  DashboardSummary,
  UploadedVideo,
  User,
  Violation,
} from './types';

type Tab = 'dashboard' | 'cameras' | 'violations' | 'videos' | 'map' | 'settings';

const VIOLATION_LABELS: Record<string, string> = {
  red_light: 'Vượt đèn đỏ',
  wrong_lane: 'Sai làn đường',
  wrong_way: 'Đi ngược chiều',
  stop_line: 'Vượt vạch dừng',
  no_helmet: 'Không đội mũ BH',
  speeding: 'Quá tốc độ',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [wsConnected, setWsConnected] = useState(false);

  const [email, setEmail] = useState('admin@traffic.ai');
  const [password, setPassword] = useState('Admin@12345');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [videos, setVideos] = useState<UploadedVideo[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCam, setUploadCam] = useState('CAM-Q1-01');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [addCamOpen, setAddCamOpen] = useState(false);
  const [newCam, setNewCam] = useState({
    code: 'CAM-NEW-01',
    name: '',
    location: '',
    zone: 'Quận 1',
    latitude: 10.7769,
    longitude: 106.7009,
    rtsp_url: 'rtsp://camera-host:554/stream1',
  });

  const loadAll = useCallback(async () => {
    try {
      setDataError(null);
      const q = new URLSearchParams();
      if (statusFilter) q.set('status', statusFilter);
      if (search.trim()) q.set('search', search.trim());
      const [dash, cams, viols, ana, vids] = await Promise.all([
        apiFetch<DashboardSummary>('/api/dashboard'),
        apiFetch<Camera[]>('/api/cameras'),
        apiFetch<Violation[]>(`/api/violations${q.toString() ? `?${q}` : ''}`),
        apiFetch<AnalyticsResponse>('/api/analytics?days=7'),
        apiFetch<UploadedVideo[]>('/api/videos'),
      ]);
      setDashboard(dash);
      setCameras(cams);
      setViolations(viols);
      setAnalytics(ana);
      setVideos(vids);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Không thể tải dữ liệu');
    }
  }, [statusFilter, search]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    apiFetch<User>('/api/auth/me')
      .then((u) => setUser(u))
      .catch(() => tokenStore.clear());
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadAll();
  }, [user, loadAll]);

  useEffect(() => {
    if (!user) return;
    const token = tokenStore.get();
    if (!token) return;
    const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = () => {
      void loadAll();
    };
    return () => ws.close();
  }, [user, loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    setAuthError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      tokenStore.set(res.access_token);
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleLogout = () => {
    tokenStore.clear();
    setUser(null);
    setDashboard(null);
  };

  const handleVerify = async (
    id: number,
    status: 'verified' | 'rejected' | 'processed'
  ) => {
    await apiFetch(`/api/violations/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, review_notes: reviewNotes }),
    });
    setSelectedViolation(null);
    await loadAll();
  };

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/cameras', {
      method: 'POST',
      body: JSON.stringify(newCam),
    });
    setAddCamOpen(false);
    await loadAll();
  };

  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setUploadFeedback({ kind: 'err', text: 'Vui lòng chọn file video (.mp4, .mov, .avi, .mkv, .webm).' });
      return;
    }
    if (uploadFile.size > 50 * 1024 * 1024) {
      setUploadFeedback({ kind: 'err', text: 'File vượt quá giới hạn 50 MB trên Cloud Run Starter Tier.' });
      return;
    }
    setUploading(true);
    setUploadFeedback(null);
    try {
      const form = new FormData();
      form.append('file', uploadFile);
      form.append('camera_code', uploadCam);
      form.append('notes', uploadNotes);
      const res = await apiFetch<UploadedVideo>('/api/videos/upload', {
        method: 'POST',
        body: form,
      });
      setUploadFeedback({ kind: 'ok', text: res.message });
      setUploadFile(null);
      setUploadNotes('');
      await loadAll();
    } catch (err) {
      setUploadFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Tải video thất bại',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    await apiFetch(`/api/videos/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  if (!user) {
    return (
      <div className="login-shell">
        <form className="card login-card" onSubmit={handleLogin}>
          <div className="brand">
            <div className="brand-icon">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1>TRAFFIC AI</h1>
              <span>Smart City Control Center</span>
            </div>
          </div>
          {authError ? <div className="badge badge-red">{authError}</div> : null}
          <div>
            <label className="muted">Email</label>
            <input
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
            />
          </div>
          <div>
            <label className="muted">Mật khẩu</label>
            <input
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
            />
          </div>
          <button className="btn btn-cyan" type="submit" disabled={loadingAuth}>
            {loadingAuth ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống'}
          </button>
          <p className="muted" style={{ fontSize: 11, textAlign: 'center' }}>
            Demo khi SEED_DEMO=true: admin@traffic.ai / Admin@12345
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1>TRAFFIC AI</h1>
            <span>Control Center</span>
          </div>
        </div>

        <nav className="nav-list">
          <button
            className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setTab('dashboard')}
          >
            <LayoutDashboard size={18} /> Dashboard
          </button>
          <button
            className={`nav-btn ${tab === 'cameras' ? 'active' : ''}`}
            onClick={() => setTab('cameras')}
          >
            <CameraIcon size={18} /> Cameras
          </button>
          <button
            className={`nav-btn ${tab === 'violations' ? 'active' : ''}`}
            onClick={() => setTab('violations')}
          >
            <AlertTriangle size={18} /> Violations
          </button>
          <button
            className={`nav-btn ${tab === 'videos' ? 'active' : ''}`}
            onClick={() => setTab('videos')}
          >
            <Upload size={18} /> Tải video
          </button>
          <button
            className={`nav-btn ${tab === 'map' ? 'active' : ''}`}
            onClick={() => setTab('map')}
          >
            <MapPin size={18} /> Map Monitoring
          </button>
          <button
            className={`nav-btn ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Settings size={18} /> Settings
          </button>
        </nav>

        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{user.full_name}</div>
          <div className="muted" style={{ fontSize: 11 }}>
            {user.email} • {user.role.toUpperCase()}
          </div>
          <button
            className="btn btn-ghost"
            style={{ width: '100%', marginTop: 10 }}
            onClick={handleLogout}
          >
            <LogOut size={15} /> Đăng xuất
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h2>
              {tab === 'dashboard'
                ? 'Tổng quan điều hành giao thông'
                : tab === 'cameras'
                  ? 'Giám sát Camera đa luồng'
                  : tab === 'violations'
                    ? 'Quản lý vi phạm & bằng chứng'
                    : tab === 'videos'
                      ? 'Tải video giao thông & xem lại'
                      : tab === 'map'
                        ? 'Bản đồ camera & khu vực'
                        : 'Cấu hình & Bảo mật'}
            </h2>
            <p className="muted">
              Hệ thống phát hiện vi phạm giao thông đa nền tảng
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {dashboard ? (
              <span
                className={`badge ${
                  dashboard.ai_mode === 'mock' ? 'badge-amber' : 'badge-green'
                }`}
              >
                {dashboard.ai_mode === 'mock' ? 'MOCK / DEMO MODE' : 'AI LIVE'}
              </span>
            ) : null}
            <span className={`badge ${wsConnected ? 'badge-cyan' : 'badge-red'}`}>
              {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
              {wsConnected ? 'WS LIVE' : 'WS OFFLINE'}
            </span>
            <button className="btn btn-ghost" onClick={() => void loadAll()}>
              <RefreshCw size={14} /> Làm mới
            </button>
          </div>
        </header>

        {dataError ? (
          <div className="card" style={{ borderColor: 'var(--red)' }}>
            <strong style={{ color: 'var(--red)' }}>Lỗi tải dữ liệu:</strong> {dataError}
          </div>
        ) : null}

        {tab === 'dashboard' && dashboard ? (
          <>
            <section className="grid-4">
              <div className="card">
                <div className="muted">Tổng camera</div>
                <div className="stat-value" style={{ color: 'var(--cyan)' }}>
                  {dashboard.total_cameras}
                </div>
                <div className="muted">
                  {dashboard.online_cameras} online / {dashboard.offline_cameras} offline
                </div>
              </div>
              <div className="card">
                <div className="muted">Trạng thái kết nối</div>
                <div className="stat-value" style={{ color: 'var(--green)' }}>
                  {dashboard.total_cameras
                    ? `${Math.round((dashboard.online_cameras / dashboard.total_cameras) * 100)}%`
                    : '0%'}
                </div>
                <div className="muted">Camera đang hoạt động</div>
              </div>
              <div className="card">
                <div className="muted">Phương tiện nhận diện</div>
                <div className="stat-value">
                  {dashboard.vehicles_detected_today.toLocaleString()}
                </div>
                <div className="muted">Lượt trong ngày</div>
              </div>
              <div className="card">
                <div className="muted">Vi phạm hôm nay</div>
                <div className="stat-value" style={{ color: 'var(--red)' }}>
                  {dashboard.violations_today}
                </div>
                <div className="muted">{dashboard.pending_violations} chờ xác minh</div>
              </div>
            </section>

            <section className="grid-2">
              <div className="card">
                <h3 style={{ marginBottom: 14 }}>Biểu đồ vi phạm theo loại</h3>
                {dashboard.violations_by_type.map((item) => {
                  const max = Math.max(...dashboard.violations_by_type.map((x) => x.count), 1);
                  return (
                    <div className="bar-row" key={item.label}>
                      <span className="muted">
                        {VIOLATION_LABELS[item.label] ?? item.label}
                      </span>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${Math.max((item.count / max) * 100, 4)}%` }}
                        />
                      </div>
                      <strong>{item.count}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 14 }}>Hoạt động AI gần đây</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {dashboard.recent_ai_activities.map((a) => (
                    <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <Activity
                        size={16}
                        color={
                          a.severity === 'critical'
                            ? '#F04452'
                            : a.severity === 'warning'
                              ? '#F59E0B'
                              : '#16C8F5'
                        }
                      />
                      <div>
                        <div style={{ fontSize: 13 }}>{a.message}</div>
                        <div className="muted" style={{ fontSize: 11 }}>
                          {new Date(a.timestamp).toLocaleString('vi-VN')}
                          {a.is_mock ? ' • MOCK' : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="card" style={{ overflowX: 'auto' }}>
              <h3 style={{ marginBottom: 12 }}>Sự kiện mới nhất</h3>
              <table>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Biển số</th>
                    <th>Loại vi phạm</th>
                    <th>Camera</th>
                    <th>Độ tin cậy</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.recent_events.map((v) => (
                    <tr key={v.id}>
                      <td>{v.code}</td>
                      <td style={{ color: 'var(--cyan)', fontWeight: 700 }}>{v.license_plate}</td>
                      <td>{VIOLATION_LABELS[v.violation_type] ?? v.violation_type}</td>
                      <td>{v.camera_name}</td>
                      <td>{(v.confidence * 100).toFixed(0)}%</td>
                      <td>
                        <span
                          className={`badge ${
                            v.status === 'verified'
                              ? 'badge-green'
                              : v.status === 'rejected'
                                ? 'badge-neutral'
                                : v.status === 'processed'
                                  ? 'badge-cyan'
                                  : 'badge-red'
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        ) : null}

        {tab === 'cameras' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              {user.role === 'admin' || user.role === 'operator' ? (
                <button className="btn btn-cyan" onClick={() => setAddCamOpen(true)}>
                  <Plus size={16} /> Thêm camera
                </button>
              ) : null}
            </div>
            <div className="grid-3">
              {cameras.map((cam) => (
                <div className="card" key={cam.id}>
                  <div className="cam-preview">
                    <CameraIcon
                      size={28}
                      color={cam.status === 'online' ? '#16C8F5' : '#F04452'}
                    />
                    <span className="muted" style={{ fontSize: 11 }}>
                      {cam.stream?.hls_url ? 'HLS READY' : 'NO STREAM'} •{' '}
                      {cam.is_mock ? 'MOCK' : 'LIVE'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{cam.name}</strong>
                    <span className={`badge ${cam.status === 'online' ? 'badge-green' : 'badge-red'}`}>
                      {cam.status}
                    </span>
                  </div>
                  <p className="muted" style={{ marginTop: 4 }}>
                    {cam.code} • {cam.zone} • {cam.location}
                  </p>
                  <p className="muted" style={{ marginTop: 4, fontSize: 11 }}>
                    Nguồn: {cam.stream?.masked_source_url ?? 'N/A'}
                  </p>
                  <p className="muted" style={{ marginTop: 4, fontSize: 11 }}>
                    Hiệu chuẩn tốc độ:{' '}
                    {cam.is_calibrated ? 'Đã hiệu chuẩn' : 'Chưa hiệu chuẩn (không đo tốc độ thực)'}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {tab === 'violations' ? (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, overflowX: 'auto' }}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ maxWidth: 280 }}
                placeholder="Tìm biển số hoặc mã..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="input"
                style={{ maxWidth: 180 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
                <option value="processed">Processed</option>
              </select>
            </div>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Biển số</th>
                  <th>Loại vi phạm</th>
                  <th>Phương tiện</th>
                  <th>Vị trí</th>
                  <th>Thời gian</th>
                  <th>Trạng thái</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {violations.map((v) => (
                  <tr key={v.id}>
                    <td>{v.code}</td>
                    <td style={{ color: 'var(--cyan)', fontWeight: 700 }}>{v.license_plate}</td>
                    <td>{VIOLATION_LABELS[v.violation_type] ?? v.violation_type}</td>
                    <td>{v.vehicle_type}</td>
                    <td>{v.location}</td>
                    <td>{new Date(v.timestamp).toLocaleString('vi-VN')}</td>
                    <td>
                      <span
                        className={`badge ${
                          v.status === 'verified'
                            ? 'badge-green'
                            : v.status === 'rejected'
                              ? 'badge-neutral'
                              : v.status === 'processed'
                                ? 'badge-cyan'
                                : 'badge-red'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-ghost"
                        onClick={() => {
                          setSelectedViolation(v);
                          setReviewNotes(v.review_notes ?? '');
                        }}
                      >
                        Xem / Xác minh
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {tab === 'videos' ? (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={handleUploadVideo}>
              <h3>Tải video giao thông lên</h3>
              <p className="muted">
                Hỗ trợ `.mp4`, `.mov`, `.avi`, `.mkv`, `.webm` (tối đa 50 MB trên Cloud Run Starter Tier).
              </p>
              {uploadFeedback ? (
                <div
                  className={`badge ${uploadFeedback.kind === 'ok' ? 'badge-green' : 'badge-red'}`}
                  style={{ whiteSpace: 'normal', lineHeight: 1.4, padding: '8px 12px', borderRadius: 12 }}
                >
                  {uploadFeedback.text}
                </div>
              ) : null}
              <div>
                <label className="muted">Chọn file video từ điện thoại / PC</label>
                <input
                  className="input"
                  type="file"
                  accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,video/webm,.mp4,.mov,.avi,.mkv,.webm"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  style={{ marginTop: 6 }}
                />
                {uploadFile ? (
                  <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    Đã chọn: <strong>{uploadFile.name}</strong> ({(uploadFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                ) : null}
              </div>
              <div>
                <label className="muted">Gắn với Camera</label>
                <select
                  className="input"
                  value={uploadCam}
                  onChange={(e) => setUploadCam(e.target.value)}
                  style={{ marginTop: 6 }}
                >
                  {(cameras.length ? cameras : [{ code: 'CAM-Q1-01', name: 'Ngã tư Nguyễn Huệ - Lê Lợi' }]).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="muted">Ghi chú (tùy chọn)</label>
                <textarea
                  rows={2}
                  placeholder="VD: Đoạn ghi hình ngã tư lúc 17h..."
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  style={{ marginTop: 6 }}
                />
              </div>
              {user.role === 'viewer' ? (
                <p className="muted">Vai trò Viewer chỉ có quyền xem, không thể tải video lên.</p>
              ) : (
                <button className="btn btn-cyan" type="submit" disabled={uploading}>
                  <Upload size={16} /> {uploading ? 'Đang tải lên...' : 'Tải video lên'}
                </button>
              )}
              <p className="muted" style={{ fontSize: 11 }}>
                Lưu ý: Cloud Run Starter Tier chạy ở chế độ <code>AI_MOCK_MODE=true</code> nên video tải lên được lưu & phát lại ngay; phân tích YOLO tự động cần kết nối worker <code>ai_server/</code>.
              </p>
            </form>

            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>Video đã tải lên ({videos.length})</h3>
              </div>
              {videos.length === 0 ? (
                <p className="muted">Chưa có video nào được tải lên. Hãy chọn file bên cạnh để bắt đầu.</p>
              ) : (
                videos.map((vid) => (
                  <div
                    key={vid.id}
                    style={{
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <video
                      controls
                      preload="metadata"
                      src={`${API_BASE_URL}${vid.stream_url}`}
                      style={{ width: '100%', maxHeight: 240, borderRadius: 10, background: '#000' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 13 }}>{vid.original_name}</strong>
                      <span className={`badge ${vid.is_mock ? 'badge-amber' : 'badge-cyan'}`}>
                        {vid.is_mock ? 'QUEUED (MOCK)' : 'QUEUED'}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: 11 }}>
                      {vid.camera_code} • {(vid.size_bytes / (1024 * 1024)).toFixed(2)} MB • SHA256: {vid.sha256}
                    </div>
                    {vid.notes ? <div className="muted" style={{ fontSize: 12 }}>Ghi chú: {vid.notes}</div> : null}
                    {user.role === 'admin' || user.role === 'operator' ? (
                      <div>
                        <button className="btn btn-red" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => void handleDeleteVideo(vid.id)}>
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </section>
          </div>
        ) : null}

        {tab === 'map' && analytics ? (
          <div className="grid-2">
            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Thống kê theo khu vực</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {analytics.by_zone.map((z) => (
                  <div
                    key={z.zone}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 12,
                      background: 'var(--bg)',
                      borderRadius: 12,
                    }}
                  >
                    <div>
                      <strong>{z.zone}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {z.online_cameras}/{z.total_cameras} camera online
                      </div>
                    </div>
                    <span className="badge badge-cyan">{z.count} vi phạm</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Danh sách tọa độ camera</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cameras.map((c) => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span>
                      <strong>{c.code}</strong> — {c.location}
                    </span>
                    <span className="muted">
                      {c.latitude.toFixed(4)}, {c.longitude.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'settings' ? (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>Thông tin bảo mật & vận hành</h3>
            <p className="muted">Xác thực: JWT Bearer Token (HS256) + bcrypt password hashing.</p>
            <p className="muted">Phân quyền: RBAC (admin, operator, reviewer, viewer).</p>
            <p className="muted">Bảo vệ RTSP: Mã hóa Fernet tại backend, ẩn credentials khi trả API.</p>
            <p className="muted">Lưu trữ dữ liệu: Tự động hết hạn theo biến môi trường DATA_RETENTION_DAYS.</p>
          </div>
        ) : null}
      </main>

      {selectedViolation ? (
        <div className="modal-backdrop" onClick={() => setSelectedViolation(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>Hồ sơ {selectedViolation.code}</h3>
            <div className="muted">
              Biển số: <strong style={{ color: 'var(--cyan)' }}>{selectedViolation.license_plate}</strong> •{' '}
              {VIOLATION_LABELS[selectedViolation.violation_type] ?? selectedViolation.violation_type}
            </div>
            <div className="muted">
              Camera: {selectedViolation.camera_name} ({selectedViolation.location})
            </div>
            <div className="muted">
              Tốc độ:{' '}
              {selectedViolation.speed_kmh != null
                ? `${selectedViolation.speed_kmh} km/h`
                : 'Chưa hiệu chuẩn camera'}
            </div>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Ghi chú xác minh..."
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" onClick={() => setSelectedViolation(null)}>
                Đóng
              </button>
              <button
                className="btn btn-red"
                onClick={() => void handleVerify(selectedViolation.id, 'rejected')}
              >
                Từ chối
              </button>
              <button
                className="btn btn-cyan"
                onClick={() => void handleVerify(selectedViolation.id, 'verified')}
              >
                Xác nhận
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => void handleVerify(selectedViolation.id, 'processed')}
              >
                Processed
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {addCamOpen ? (
        <div className="modal-backdrop" onClick={() => setAddCamOpen(false)}>
          <form className="modal-box" onSubmit={handleAddCamera} onClick={(e) => e.stopPropagation()}>
            <h3>Thêm camera mới</h3>
            <input
              className="input"
              placeholder="Mã camera"
              value={newCam.code}
              onChange={(e) => setNewCam({ ...newCam, code: e.target.value })}
              required
            />
            <input
              className="input"
              placeholder="Tên camera"
              value={newCam.name}
              onChange={(e) => setNewCam({ ...newCam, name: e.target.value })}
              required
            />
            <input
              className="input"
              placeholder="Địa điểm"
              value={newCam.location}
              onChange={(e) => setNewCam({ ...newCam, location: e.target.value })}
              required
            />
            <input
              className="input"
              placeholder="Khu vực"
              value={newCam.zone}
              onChange={(e) => setNewCam({ ...newCam, zone: e.target.value })}
              required
            />
            <input
              className="input"
              placeholder="RTSP/HTTP URL"
              value={newCam.rtsp_url}
              onChange={(e) => setNewCam({ ...newCam, rtsp_url: e.target.value })}
              required
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" type="button" onClick={() => setAddCamOpen(false)}>
                Hủy
              </button>
              <button className="btn btn-cyan" type="submit">
                Tạo camera
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
