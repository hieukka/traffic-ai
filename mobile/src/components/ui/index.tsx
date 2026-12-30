import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '@/theme';

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({
  label,
  tone = 'cyan',
}: {
  label: string;
  tone?: 'cyan' | 'red' | 'green' | 'amber' | 'neutral';
}) {
  const palette = {
    cyan: { bg: colors.cyanMuted, fg: colors.cyan },
    red: { bg: colors.redMuted, fg: colors.red },
    green: { bg: colors.greenMuted, fg: colors.green },
    amber: { bg: colors.amberMuted, fg: colors.amber },
    neutral: { bg: 'rgba(148,163,184,0.14)', fg: colors.textSecondary },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent = colors.cyan,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: string;
}) {
  return (
    <Card style={styles.statCard}>
      <View style={styles.statHeader}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}>
          <Ionicons name={icon} size={18} color={accent} />
        </View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      {sublabel ? <Text style={styles.statSub}>{sublabel}</Text> : null}
    </Card>
  );
}

export function SkeletonCard({ height = 96 }: { height?: number }) {
  return <View style={[styles.skeleton, { height }]} />;
}

export function EmptyState({
  icon = 'file-tray-outline',
  title,
  description,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}) {
  return (
    <Card style={styles.stateBox}>
      <Ionicons name={icon} size={36} color={colors.textMuted} />
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateDesc}>{description}</Text>
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card style={[styles.stateBox, { borderColor: colors.red }]}>
      <Ionicons name="warning-outline" size={36} color={colors.red} />
      <Text style={styles.stateTitle}>Không thể tải dữ liệu</Text>
      <Text style={styles.stateDesc}>{message}</Text>
      {onRetry ? (
        <Pressable style={styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retryText}>Thử lại</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  variant = 'cyan',
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'cyan' | 'red' | 'ghost';
  style?: ViewStyle;
}) {
  const bg =
    variant === 'cyan'
      ? colors.cyan
      : variant === 'red'
        ? colors.red
        : 'transparent';
  const textColor = variant === 'ghost' ? colors.text : '#0B1220';

  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: variant === 'ghost' ? colors.border : bg,
          opacity: pressed || loading ? 0.78 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    padding: spacing.md,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  statSub: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  skeleton: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    opacity: 0.65,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: 8,
  },
  stateTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  stateDesc: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
  },
  retryBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.cyanMuted,
  },
  retryText: {
    color: colors.cyan,
    fontWeight: '700',
    fontSize: 13,
  },
  button: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontWeight: '700',
    fontSize: 14,
  },
});
