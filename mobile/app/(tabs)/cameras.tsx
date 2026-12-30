import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useCameras,
  useCreateCamera,
  useUpdateCamera,
} from '@/hooks/useTrafficData';
import { useAuthStore } from '@/store/authStore';
import { EmptyState, ErrorState, SkeletonCard } from '@/components/ui';
import {
  CameraFormModal,
  CameraTile,
  FullscreenPlayerModal,
} from '@/components/cameras';
import { colors, radius, spacing } from '@/theme';
import type { Camera, CameraPayload } from '@/types';

export default function CamerasScreen() {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'admin' || user?.role === 'operator';
  const { data: cameras, isLoading, isError, error, refetch, isRefetching } = useCameras();
  const createCam = useCreateCamera();
  const updateCam = useUpdateCamera();

  const [gridMode, setGridMode] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Camera | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<Camera | null>(null);

  const handleSubmit = (payload: CameraPayload) => {
    const onError = (err: unknown) => {
      Alert.alert(
        'Lỗi',
        err instanceof Error ? err.message : 'Không thể lưu camera.'
      );
    };

    if (editing) {
      updateCam.mutate(
        { id: editing.id, payload },
        {
          onSuccess: () => {
            setFormOpen(false);
            setEditing(null);
          },
          onError,
        }
      );
    } else {
      createCam.mutate(payload, {
        onSuccess: () => setFormOpen(false),
        onError,
      });
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Camera Monitoring</Text>
          <Text style={styles.sub}>
            {cameras?.length ?? 0} camera • Hỗ trợ chuyển đổi RTSP → HLS/WebRTC
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={() => setGridMode((v) => !v)}
            style={styles.iconBtn}
            accessibilityLabel="Đổi chế độ xem"
          >
            <Ionicons
              name={gridMode ? 'list-outline' : 'grid-outline'}
              size={20}
              color={colors.cyan}
            />
          </Pressable>
          {canManage ? (
            <Pressable
              onPress={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              style={[styles.iconBtn, { backgroundColor: colors.cyan }]}
              accessibilityLabel="Thêm camera"
            >
              <Ionicons name="add" size={22} color="#0B1220" />
            </Pressable>
          ) : null}
        </View>
      </View>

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
        {isLoading ? (
          <View style={{ gap: spacing.md }}>
            <SkeletonCard height={180} />
            <SkeletonCard height={180} />
          </View>
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Lỗi tải danh sách camera'}
            onRetry={() => void refetch()}
          />
        ) : !cameras?.length ? (
          <EmptyState
            icon="videocam-off-outline"
            title="Chưa có camera nào"
            description="Thêm camera RTSP/HTTP để bắt đầu giám sát và phân tích AI."
          />
        ) : gridMode ? (
          <View style={styles.grid}>
            {cameras.map((cam) => (
              <View key={cam.id} style={styles.gridItem}>
                <CameraTile
                  camera={cam}
                  compact
                  onPress={() => setSelectedPlayer(cam)}
                />
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            {cameras.map((cam) => (
              <CameraTile
                key={cam.id}
                camera={cam}
                onPress={() => setSelectedPlayer(cam)}
                onEdit={
                  canManage
                    ? () => {
                        setEditing(cam);
                        setFormOpen(true);
                      }
                    : undefined
                }
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CameraFormModal
        visible={formOpen}
        editing={editing}
        submitting={createCam.isPending || updateCam.isPending}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
      />

      <FullscreenPlayerModal
        camera={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '900' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridItem: { width: '47.5%' },
});
