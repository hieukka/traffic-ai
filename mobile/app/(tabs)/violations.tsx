import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVerifyViolation, useViolations } from '@/hooks/useTrafficData';
import { useAuthStore } from '@/store/authStore';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  PrimaryButton,
  SkeletonCard,
} from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { Violation, ViolationStatus } from '@/types';

const STATUS_FILTERS: { key: string; label: string }[] = [
  { key: '', label: 'Tất cả' },
  { key: 'pending', label: 'Pending' },
  { key: 'verified', label: 'Verified' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'processed', label: 'Processed' },
];

const VIOLATION_LABELS: Record<string, string> = {
  red_light: 'Vượt đèn đỏ',
  wrong_lane: 'Sai làn đường',
  wrong_way: 'Đi ngược chiều',
  stop_line: 'Vượt vạch dừng',
  no_helmet: 'Không đội mũ BH',
  speeding: 'Quá tốc độ',
};

export default function ViolationsScreen() {
  const user = useAuthStore((s) => s.user);
  const canVerify =
    user?.role === 'admin' || user?.role === 'operator' || user?.role === 'reviewer';

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Violation | null>(null);
  const [notes, setNotes] = useState('');

  const { data, isLoading, isError, error, refetch, isRefetching } = useViolations({
    status: statusFilter || undefined,
    search: search.trim() || undefined,
  });
  const verifyMut = useVerifyViolation();

  const openDetail = (item: Violation) => {
    setSelected(item);
    setNotes(item.review_notes ?? '');
  };

  const handleDecision = (status: ViolationStatus) => {
    if (!selected) return;
    verifyMut.mutate(
      { id: selected.id, status, review_notes: notes.trim() || undefined },
      {
        onSuccess: () => setSelected(null),
        onError: (err) =>
          Alert.alert(
            'Không thể cập nhật',
            err instanceof Error ? err.message : 'Lỗi máy chủ'
          ),
      }
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Violations</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm biển số hoặc mã vi phạm..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <Pressable
                key={f.key || 'all'}
                onPress={() => setStatusFilter(f.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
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
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : isError ? (
          <ErrorState
            message={error instanceof Error ? error.message : 'Lỗi tải hồ sơ vi phạm'}
            onRetry={() => void refetch()}
          />
        ) : !data?.length ? (
          <EmptyState
            icon="checkmark-done-circle-outline"
            title="Không có vi phạm phù hợp"
            description="Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {data.map((v) => (
              <Pressable key={v.id} onPress={() => openDetail(v)}>
                <Card style={styles.rowCard}>
                  <View style={styles.rowTop}>
                    <Text style={styles.plate}>{v.license_plate}</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {v.is_mock ? <Badge label="MOCK" tone="amber" /> : null}
                      <Badge
                        label={v.status}
                        tone={
                          v.status === 'verified'
                            ? 'green'
                            : v.status === 'rejected'
                              ? 'neutral'
                              : v.status === 'processed'
                                ? 'cyan'
                                : 'red'
                        }
                      />
                    </View>
                  </View>
                  <Text style={styles.violationType}>
                    {VIOLATION_LABELS[v.violation_type] ?? v.violation_type}
                  </Text>
                  <Text style={styles.meta}>
                    {v.code} • {v.vehicle_type} • Tin cậy {(v.confidence * 100).toFixed(0)}%
                  </Text>
                  <Text style={styles.meta}>
                    {v.camera_name} • {v.location}
                  </Text>
                  <Text style={styles.time}>
                    {new Date(v.timestamp).toLocaleString('vi-VN')}
                  </Text>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={!!selected} animationType="slide" transparent onRequestClose={() => setSelected(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {selected ? (
              <ScrollView contentContainerStyle={{ gap: spacing.md }}>
                <View style={styles.rowTop}>
                  <View>
                    <Text style={styles.modalTitle}>{selected.license_plate}</Text>
                    <Text style={styles.meta}>{selected.code}</Text>
                  </View>
                  <Pressable onPress={() => setSelected(null)}>
                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.evidenceBox}>
                  <Ionicons name="film-outline" size={32} color={colors.cyan} />
                  <Text style={styles.meta}>
                    Bằng chứng: {selected.evidence.length} tệp (ảnh/video)
                  </Text>
                  {selected.requires_manual_check ? (
                    <Badge label="Cần xác minh thủ công" tone="amber" />
                  ) : null}
                </View>

                <Card style={{ gap: 6, backgroundColor: colors.bg }}>
                  <Text style={styles.detailLine}>Loại vi phạm: {VIOLATION_LABELS[selected.violation_type] ?? selected.violation_type}</Text>
                  <Text style={styles.detailLine}>Phương tiện: {selected.vehicle_type}</Text>
                  <Text style={styles.detailLine}>Độ tin cậy AI: {(selected.confidence * 100).toFixed(1)}%</Text>
                  <Text style={styles.detailLine}>
                    Tốc độ: {selected.speed_kmh != null ? `${selected.speed_kmh} km/h` : 'Chưa hiệu chuẩn camera'}
                  </Text>
                  <Text style={styles.detailLine}>Vị trí: {selected.location}</Text>
                </Card>

                {canVerify ? (
                  <>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Ghi chú xác minh của cán bộ..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={[styles.searchInput, { minHeight: 74, textAlignVertical: 'top' }]}
                    />
                    <View style={styles.btnRow}>
                      <PrimaryButton
                        title="Xác nhận"
                        onPress={() => handleDecision('verified')}
                        loading={verifyMut.isPending}
                        style={{ flex: 1 }}
                      />
                      <PrimaryButton
                        title="Từ chối"
                        variant="red"
                        onPress={() => handleDecision('rejected')}
                        loading={verifyMut.isPending}
                        style={{ flex: 1 }}
                      />
                    </View>
                    <PrimaryButton
                      title="Đánh dấu đã xử lý (Processed)"
                      variant="ghost"
                      onPress={() => handleDecision('processed')}
                      loading={verifyMut.isPending}
                    />
                  </>
                ) : (
                  <Text style={styles.meta}>
                    Vai trò hiện tại ({user?.role}) chỉ có quyền xem hồ sơ.
                  </Text>
                )}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: 22, fontWeight: '900' },
  searchInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  filterRow: { gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.cyanMuted, borderColor: colors.cyan },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: colors.cyan },
  content: { padding: spacing.lg, paddingBottom: 32 },
  rowCard: { gap: 4, padding: spacing.md },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plate: { color: colors.cyan, fontSize: 17, fontWeight: '800', letterSpacing: 0.6 },
  violationType: { color: colors.text, fontSize: 14, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  time: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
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
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  evidenceBox: {
    backgroundColor: '#0A101D',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 8,
  },
  detailLine: { color: colors.text, fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: spacing.sm },
});
