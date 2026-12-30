import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDashboard } from '@/hooks/useTrafficData';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  SkeletonCard,
  StatCard,
} from '@/components/ui';
import { MiniBarChart, VolumeLineChart } from '@/components/charts';
import { colors, spacing } from '@/theme';

const VIOLATION_LABELS: Record<string, string> = {
  red_light: 'Vượt đèn đỏ',
  wrong_lane: 'Sai làn',
  wrong_way: 'Ngược chiều',
  stop_line: 'Đè vạch dừng',
  no_helmet: 'Không đội mũ',
  speeding: 'Quá tốc độ',
};

export default function DashboardScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useDashboard();

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.cyan}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>SMART CITY CONTROL CENTER</Text>
            <Text style={styles.title}>TRAFFIC AI</Text>
          </View>
          {data ? (
            <Badge
              label={data.ai_mode === 'mock' ? 'MOCK MODE' : 'AI LIVE'}
              tone={data.ai_mode === 'mock' ? 'amber' : 'green'}
            />
          ) : null}
        </View>

        {isLoading ? (
          <View style={{ gap: spacing.md }}>
            <View style={styles.grid}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
            <SkeletonCard height={160} />
            <SkeletonCard height={160} />
          </View>
        ) : isError || !data ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Lỗi kết nối API'}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            <Animated.View entering={FadeInDown.duration(300)} style={styles.grid}>
              <StatCard
                label="Tổng camera"
                value={data.total_cameras}
                sublabel={`${data.online_cameras} online • ${data.offline_cameras} offline`}
                icon="videocam-outline"
                accent={colors.cyan}
              />
              <StatCard
                label="Online / Offline"
                value={`${data.online_cameras}/${data.offline_cameras}`}
                sublabel="Trạng thái kết nối"
                icon="pulse-outline"
                accent={data.offline_cameras > 0 ? colors.amber : colors.green}
              />
              <StatCard
                label="Phương tiện hôm nay"
                value={data.vehicles_detected_today.toLocaleString()}
                sublabel="Tổng lượt nhận diện"
                icon="car-sport-outline"
                accent={colors.cyan}
              />
              <StatCard
                label="Vi phạm hôm nay"
                value={data.violations_today}
                sublabel={`${data.pending_violations} chờ xác minh`}
                icon="alert-circle-outline"
                accent={colors.red}
              />
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(80).duration(320)}>
              <Card>
                <Text style={styles.cardTitle}>Lưu lượng phương tiện theo giờ</Text>
                <VolumeLineChart data={data.traffic_volume_series} />
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(140).duration(320)}>
              <Card>
                <Text style={styles.cardTitle}>Phân loại vi phạm</Text>
                {data.violations_by_type.length ? (
                  <MiniBarChart
                    data={data.violations_by_type.map((v) => ({
                      label: VIOLATION_LABELS[v.label] ?? v.label,
                      count: v.count,
                    }))}
                  />
                ) : (
                  <Text style={styles.muted}>Chưa có dữ liệu vi phạm.</Text>
                )}
              </Card>
            </Animated.View>

            <Card>
              <Text style={styles.cardTitle}>Hoạt động AI gần đây</Text>
              <View style={{ gap: 10 }}>
                {data.recent_ai_activities.length ? (
                  data.recent_ai_activities.map((item) => (
                    <View key={item.id} style={styles.activityRow}>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor:
                              item.severity === 'critical'
                                ? colors.red
                                : item.severity === 'warning'
                                  ? colors.amber
                                  : colors.cyan,
                          },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.activityText}>{item.message}</Text>
                        <Text style={styles.activityMeta}>
                          {new Date(item.timestamp).toLocaleTimeString('vi-VN')}
                          {item.is_mock ? ' • MOCK' : ''}
                        </Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <Text style={styles.muted}>Chưa có hoạt động AI.</Text>
                )}
              </View>
            </Card>

            <View style={{ gap: spacing.sm }}>
              <Text style={styles.sectionTitle}>Sự kiện mới nhất</Text>
              {data.recent_events.length ? (
                data.recent_events.map((ev) => (
                  <Card key={ev.id} style={styles.eventCard}>
                    <View style={styles.eventTop}>
                      <Text style={styles.plate}>{ev.license_plate}</Text>
                      <Badge
                        label={ev.status}
                        tone={
                          ev.status === 'verified'
                            ? 'green'
                            : ev.status === 'rejected'
                              ? 'neutral'
                              : ev.status === 'processed'
                                ? 'cyan'
                                : 'red'
                        }
                      />
                    </View>
                    <Text style={styles.eventDesc}>
                      {VIOLATION_LABELS[ev.violation_type] ?? ev.violation_type} •{' '}
                      {ev.vehicle_type} • {(ev.confidence * 100).toFixed(0)}%
                    </Text>
                    <Text style={styles.activityMeta}>
                      {ev.camera_name} • {ev.location}
                      {ev.is_mock ? ' • MOCK' : ''}
                    </Text>
                  </Card>
                ))
              ) : (
                <EmptyState
                  title="Chưa có sự kiện"
                  description="Các vi phạm mới từ AI Server sẽ hiển thị tại đây theo thời gian thực."
                />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 36 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kicker: { color: colors.cyan, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cardTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.textMuted, fontSize: 13 },
  activityRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  activityText: { color: colors.text, fontSize: 13 },
  activityMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  eventCard: { gap: 4, padding: spacing.md },
  eventTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plate: { color: colors.cyan, fontSize: 16, fontWeight: '800', letterSpacing: 0.6 },
  eventDesc: { color: colors.text, fontSize: 13, fontWeight: '600' },
});
