import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useAnalytics, useCameras } from '@/hooks/useTrafficData';
import { Badge, Card, ErrorState, SkeletonCard } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { Camera } from '@/types';

export default function MapScreen() {
  const { data: cameras, isLoading, isError, error, refetch } = useCameras();
  const { data: analytics } = useAnalytics(7);
  const [selected, setSelected] = useState<Camera | null>(null);

  const projected = useMemo(() => {
    if (!cameras?.length) return [];
    const lats = cameras.map((c) => c.latitude);
    const lngs = cameras.map((c) => c.longitude);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const pad = 42;
    const width = 340;
    const height = 240;

    return cameras.map((cam) => {
      const nx = maxLng === minLng ? 0.5 : (cam.longitude - minLng) / (maxLng - minLng);
      const ny = maxLat === minLat ? 0.5 : 1 - (cam.latitude - minLat) / (maxLat - minLat);
      return {
        cam,
        x: pad + nx * (width - pad * 2),
        y: pad + ny * (height - pad * 2),
      };
    });
  }, [cameras]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Map Monitoring</Text>
        <Text style={styles.sub}>Phân bố camera & thống kê vi phạm theo khu vực</Text>

        {isLoading ? (
          <SkeletonCard height={250} />
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Lỗi tải dữ liệu bản đồ'}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            <Card style={styles.mapCard}>
              <Svg width="100%" height={240} viewBox="0 0 340 240">
                <Rect x={0} y={0} width={340} height={240} fill="#0A111F" rx={12} />
                {[60, 120, 180].map((y) => (
                  <Line key={`h-${y}`} x1={0} y1={y} x2={340} y2={y} stroke="#19253C" strokeWidth={1} />
                ))}
                {[85, 170, 255].map((x) => (
                  <Line key={`v-${x}`} x1={x} y1={0} x2={x} y2={240} stroke="#19253C" strokeWidth={1} />
                ))}
                {projected.map(({ cam, x, y }) => {
                  const isOnline = cam.status === 'online';
                  const active = selected?.id === cam.id;
                  return (
                    <React.Fragment key={cam.id}>
                      <Circle
                        cx={x}
                        cy={y}
                        r={active ? 18 : 13}
                        fill={isOnline ? 'rgba(22,200,245,0.18)' : 'rgba(240,68,82,0.2)'}
                      />
                      <Circle
                        cx={x}
                        cy={y}
                        r={6.5}
                        fill={isOnline ? colors.cyan : colors.red}
                        onPress={() => setSelected(cam)}
                      />
                      <SvgText
                        x={x}
                        y={y - 12}
                        fill={colors.text}
                        fontSize={9}
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {cam.code}
                      </SvgText>
                    </React.Fragment>
                  );
                })}
              </Svg>
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: colors.cyan }]} />
                  <Text style={styles.legendText}>Online</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: colors.red }]} />
                  <Text style={styles.legendText}>Offline</Text>
                </View>
              </View>
            </Card>

            {selected ? (
              <Card style={{ borderColor: colors.cyan, gap: 6 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.camName}>{selected.name}</Text>
                  <Badge
                    label={selected.status}
                    tone={selected.status === 'online' ? 'green' : 'red'}
                  />
                </View>
                <Text style={styles.meta}>{selected.code} • {selected.zone}</Text>
                <Text style={styles.meta}>{selected.location}</Text>
                <Text style={styles.meta}>
                  Tọa độ: {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
                </Text>
              </Card>
            ) : null}

            <Text style={styles.sectionTitle}>Khu vực giám sát</Text>
            <View style={{ gap: spacing.sm }}>
              {(analytics?.by_zone ?? []).map((z) => (
                <Card key={z.zone} style={styles.zoneCard}>
                  <View>
                    <Text style={styles.zoneName}>{z.zone}</Text>
                    <Text style={styles.meta}>
                      {z.online_cameras}/{z.total_cameras} camera hoạt động
                    </Text>
                  </View>
                  <Badge label={`${z.count} vi phạm`} tone="cyan" />
                </Card>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Chọn nhanh camera</Text>
            <View style={styles.quickList}>
              {(cameras ?? []).map((cam) => (
                <Pressable
                  key={cam.id}
                  onPress={() => setSelected(cam)}
                  style={[
                    styles.quickChip,
                    selected?.id === cam.id && { borderColor: colors.cyan },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: cam.status === 'online' ? colors.cyan : colors.red },
                    ]}
                  />
                  <Text style={styles.quickText}>{cam.code}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900' },
  sub: { color: colors.textSecondary, fontSize: 12 },
  mapCard: { padding: spacing.sm, gap: spacing.sm },
  legend: { flexDirection: 'row', gap: 16, paddingHorizontal: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.textSecondary, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  camName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 4 },
  zoneCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  zoneName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  quickList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickText: { color: colors.text, fontSize: 12, fontWeight: '600' },
});
