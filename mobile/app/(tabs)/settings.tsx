import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL, WS_URL } from '@/services/api';
import { Badge, Card, PrimaryButton } from '@/components/ui';
import { colors, spacing } from '@/theme';

export default function SettingsScreen() {
  const { user, clearSession } = useAuthStore();
  const [pushViolations, setPushViolations] = useState(true);
  const [pushOffline, setPushOffline] = useState(true);
  const [pushAiErrors, setPushAiErrors] = useState(true);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        <Card style={{ gap: 8 }}>
          <View style={styles.row}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={22} color={colors.cyan} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.full_name ?? 'Operator'}</Text>
              <Text style={styles.meta}>{user?.email}</Text>
            </View>
            <Badge label={user?.role ?? 'viewer'} tone="cyan" />
          </View>
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={styles.cardTitle}>Thông báo realtime</Text>
          <ToggleRow
            label="Vi phạm mới cần xác minh"
            value={pushViolations}
            onValueChange={setPushViolations}
          />
          <ToggleRow
            label="Camera mất kết nối / kết nối lại"
            value={pushOffline}
            onValueChange={setPushOffline}
          />
          <ToggleRow
            label="Lỗi xử lý AI"
            value={pushAiErrors}
            onValueChange={setPushAiErrors}
          />
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={styles.cardTitle}>Kết nối & Bảo mật</Text>
          <Text style={styles.meta}>REST API: {API_BASE_URL}</Text>
          <Text style={styles.meta}>WebSocket: {WS_URL}</Text>
          <Text style={styles.meta}>Token: Lưu an toàn trong Expo SecureStore</Text>
          <Text style={styles.meta}>RTSP Credentials: Mã hóa Fernet phía backend</Text>
          <Text style={styles.meta}>Chính sách lưu trữ dữ liệu: Cấu hình DATA_RETENTION_DAYS</Text>
        </Card>

        <PrimaryButton
          title="Đăng xuất"
          variant="red"
          onPress={() => void clearSession()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function ToggleRow({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.cyanMuted }}
        thumbColor={value ? colors.cyan : colors.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.cyanMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: { color: colors.text, fontSize: 14, flex: 1, paddingRight: 12 },
});
