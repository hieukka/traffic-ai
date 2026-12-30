import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card, PrimaryButton } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { Camera, CameraPayload } from '@/types';

export function CameraTile({
  camera,
  compact = false,
  onPress,
  onEdit,
}: {
  camera: Camera;
  compact?: boolean;
  onPress: () => void;
  onEdit?: () => void;
}) {
  const isOnline = camera.status === 'online';
  const statusTone = isOnline ? 'green' : camera.status === 'degraded' ? 'amber' : 'red';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>
      <Card style={[styles.tile, compact ? styles.tileCompact : undefined]}>
        <View style={styles.preview}>
          <Ionicons
            name={isOnline ? 'videocam' : 'videocam-off'}
            size={compact ? 24 : 32}
            color={isOnline ? colors.cyan : colors.red}
          />
          <View style={styles.overlayTop}>
            <Badge label={camera.status.toUpperCase()} tone={statusTone} />
            {camera.is_mock ? <Badge label="MOCK" tone="amber" /> : null}
          </View>
          <View style={styles.overlayBottom}>
            <Text style={styles.codecText}>
              {camera.stream?.hls_url ? 'HLS READY' : 'NO STREAM'} •{' '}
              {camera.ai_enabled ? 'AI ON' : 'AI OFF'}
            </Text>
            {camera.is_calibrated ? (
              <Text style={styles.calibratedText}>CALIBRATED</Text>
            ) : (
              <Text style={styles.uncalibratedText}>SPEED UNCALIB.</Text>
            )}
          </View>
        </View>

        <View style={styles.tileInfo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.camName} numberOfLines={1}>
              {camera.name}
            </Text>
            <Text style={styles.camLoc} numberOfLines={1}>
              {camera.code} • {camera.location}
            </Text>
          </View>
          {onEdit && !compact ? (
            <Pressable onPress={onEdit} style={styles.editBtn}>
              <Ionicons name="create-outline" size={18} color={colors.cyan} />
            </Pressable>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

export function CameraFormModal({
  visible,
  editing,
  submitting,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  editing: Camera | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CameraPayload) => void;
}) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [zone, setZone] = useState('Quận 1');
  const [lat, setLat] = useState('10.7769');
  const [lng, setLng] = useState('106.7009');
  const [rtspUrl, setRtspUrl] = useState('rtsp://example-cam:554/stream1');
  const [aiEnabled, setAiEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editing) {
      setCode(editing.code);
      setName(editing.name);
      setLocation(editing.location);
      setZone(editing.zone);
      setLat(String(editing.latitude));
      setLng(String(editing.longitude));
      setRtspUrl('');
      setAiEnabled(editing.ai_enabled);
    } else {
      setCode('CAM-NEW-01');
      setName('');
      setLocation('');
      setZone('Quận 1');
      setLat('10.7769');
      setLng('106.7009');
      setRtspUrl('rtsp://camera-host:554/stream1');
      setAiEnabled(true);
    }
    setError(null);
  }, [editing, visible]);

  const handleSave = () => {
    if (!code.trim() || !name.trim() || !location.trim()) {
      setError('Vui lòng nhập đầy đủ Mã camera, Tên và Vị trí.');
      return;
    }
    if (!editing && !rtspUrl.trim()) {
      setError('Vui lòng nhập đường dẫn RTSP/HTTP nguồn (sẽ được mã hóa tại backend).');
      return;
    }
    onSubmit({
      code: code.trim(),
      name: name.trim(),
      location: location.trim(),
      zone: zone.trim() || 'Trung tâm',
      latitude: Number(lat) || 10.7769,
      longitude: Number(lng) || 106.7009,
      rtsp_url: rtspUrl.trim(),
      ai_enabled: aiEnabled,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editing ? 'Chỉnh sửa camera' : 'Thêm camera mới'}
            </Text>
            <Pressable onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: spacing.md }}>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Field label="Mã camera" value={code} onChangeText={setCode} placeholder="CAM-Q1-05" />
            <Field label="Tên camera" value={name} onChangeText={setName} placeholder="Ngã tư Lê Lợi - Pasteur" />
            <Field label="Địa điểm" value={location} onChangeText={setLocation} placeholder="Đường Lê Lợi, Q1" />
            <Field label="Khu vực" value={zone} onChangeText={setZone} placeholder="Quận 1" />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Field label="Vĩ độ (Lat)" value={lat} onChangeText={setLat} keyboardType="numeric" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Kinh độ (Lng)" value={lng} onChangeText={setLng} keyboardType="numeric" />
              </View>
            </View>
            <Field
              label={editing ? 'RTSP/HTTP URL mới (để trống nếu giữ nguyên)' : 'RTSP/HTTP URL (mã hóa Fernet tại server)'}
              value={rtspUrl}
              onChangeText={setRtspUrl}
              placeholder="rtsp://user:pass@ip:554/stream1"
              autoCapitalize="none"
            />
            <View style={styles.switchRow}>
              <Text style={styles.label}>Kích hoạt phân tích AI</Text>
              <Switch
                value={aiEnabled}
                onValueChange={setAiEnabled}
                trackColor={{ false: colors.border, true: colors.cyanMuted }}
                thumbColor={aiEnabled ? colors.cyan : colors.textMuted}
              />
            </View>
            <PrimaryButton title={editing ? 'Lưu thay đổi' : 'Tạo camera'} onPress={handleSave} loading={submitting} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function FullscreenPlayerModal({
  camera,
  onClose,
}: {
  camera: Camera | null;
  onClose: () => void;
}) {
  if (!camera) return null;
  const isOnline = camera.status === 'online';

  return (
    <Modal visible={!!camera} animationType="fade" onRequestClose={onClose}>
      <View style={styles.playerRoot}>
        <View style={styles.playerHeader}>
          <View>
            <Text style={styles.playerTitle}>{camera.name}</Text>
            <Text style={styles.playerSub}>
              {camera.code} • {camera.location}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeCircle}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.playerStage}>
          <Ionicons
            name={isOnline ? 'radio-outline' : 'alert-circle-outline'}
            size={48}
            color={isOnline ? colors.cyan : colors.red}
          />
          <Text style={styles.playerStageTitle}>
            {camera.is_mock
              ? 'Chế độ mô phỏng (Mock Stream)'
              : isOnline
                ? 'Sẵn sàng phát HLS / WebRTC'
                : 'Camera đang mất kết nối'}
          </Text>
          <Text style={styles.playerStageHint}>
            Expo không phát RTSP trực tiếp. Backend chuyển đổi qua MediaMTX/FFmpeg sang HLS:
          </Text>
          <Text style={styles.streamUrl}>
            {camera.stream?.hls_url ?? 'Chưa cấu hình luồng HLS'}
          </Text>
          <View style={styles.detectionBadgeRow}>
            <Badge label={camera.ai_enabled ? 'YOLO + ByteTrack ACTIVE' : 'AI PAUSED'} tone="cyan" />
            <Badge
              label={camera.is_calibrated ? 'Speed Calibrated' : 'Speed Uncalibrated'}
              tone={camera.is_calibrated ? 'green' : 'amber'}
            />
          </View>
        </View>

        <Card style={{ marginHorizontal: spacing.lg }}>
          <Text style={styles.metaLine}>Nguồn (đã ẩn thông tin đăng nhập): {camera.stream?.masked_source_url ?? 'N/A'}</Text>
          <Text style={styles.metaLine}>Độ phân giải / FPS: {camera.stream?.resolution ?? 'N/A'} • {camera.stream?.fps ?? 0} fps</Text>
          <Text style={styles.metaLine}>Codec: {camera.stream?.codec ?? 'H264'}</Text>
        </Card>
      </View>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 0, overflow: 'hidden' },
  tileCompact: { flex: 1 },
  preview: {
    height: 120,
    backgroundColor: '#0A101D',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  overlayTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overlayBottom: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  codecText: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' },
  calibratedText: { color: colors.green, fontSize: 10, fontWeight: '700' },
  uncalibratedText: { color: colors.amber, fontSize: 10, fontWeight: '700' },
  tileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: 8,
  },
  camName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  camLoc: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.cyanMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 18, 0.78)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  errorText: { color: colors.red, fontSize: 13, fontWeight: '600' },
  playerRoot: { flex: 1, backgroundColor: colors.bg, paddingTop: 48, gap: spacing.lg },
  playerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  playerTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  playerSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  closeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerStage: {
    marginHorizontal: spacing.lg,
    height: 280,
    borderRadius: radius.xl,
    backgroundColor: '#060A12',
    borderWidth: 1,
    borderColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: 10,
  },
  playerStageTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  playerStageHint: { color: colors.textSecondary, fontSize: 12, textAlign: 'center' },
  streamUrl: { color: colors.cyan, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  detectionBadgeRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  metaLine: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
});
