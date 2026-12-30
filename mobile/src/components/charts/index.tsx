import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '@/theme';

export function MiniBarChart({
  data,
  accent = colors.red,
}: {
  data: { label: string; count: number }[];
  accent?: string;
}) {
  if (!data.length) return null;
  const max = Math.max(...data.map((d) => d.count), 1);

  return (
    <View style={styles.barList}>
      {data.map((item) => {
        const pct = Math.max((item.count / max) * 100, 4);
        return (
          <View key={item.label} style={styles.barRow}>
            <Text style={styles.barLabel} numberOfLines={1}>
              {item.label}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: accent }]} />
            </View>
            <Text style={styles.barVal}>{item.count}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function VolumeLineChart({
  data,
}: {
  data: { hour: string; count: number }[];
}) {
  if (!data.length) return null;
  const width = 320;
  const height = 140;
  const padX = 20;
  const padY = 18;
  const max = Math.max(...data.map((d) => d.count), 1);
  const stepX = (width - padX * 2) / Math.max(data.length - 1, 1);

  const points = data.map((d, idx) => {
    const x = padX + idx * stepX;
    const y = height - padY - (d.count / max) * (height - padY * 2);
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      {[0.25, 0.5, 0.75].map((ratio) => (
        <Rect
          key={ratio}
          x={padX}
          y={padY + ratio * (height - padY * 2)}
          width={width - padX * 2}
          height={1}
          fill={colors.border}
        />
      ))}
      <Polyline
        points={polyline}
        fill="none"
        stroke={colors.cyan}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, idx) => (
        <React.Fragment key={p.hour}>
          <Circle cx={p.x} cy={p.y} r={3.5} fill={colors.cyan} />
          {idx % 2 === 0 || idx === points.length - 1 ? (
            <SvgText
              x={p.x}
              y={height - 2}
              fill={colors.textMuted}
              fontSize={9}
              textAnchor="middle"
            >
              {p.hour}
            </SvgText>
          ) : null}
        </React.Fragment>
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  barList: {
    gap: 10,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barLabel: {
    width: 96,
    color: colors.textSecondary,
    fontSize: 12,
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#0E1626',
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
  barVal: {
    width: 30,
    textAlign: 'right',
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
});
