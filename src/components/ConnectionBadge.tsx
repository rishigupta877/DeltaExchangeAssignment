import { StyleSheet, Text, View } from 'react-native';
import { useConnectionStatus } from '../hooks/useMarketData';
import type { ConnectionStatus } from '../services/ws/types';
import { useColors } from '../stores/theme';
import type { Colors } from '../theme/colors';

const APPEARANCE: Record<
  ConnectionStatus,
  { label: string; color: keyof Colors }
> = {
  live: { label: 'Live', color: 'up' },
  connecting: { label: 'Connecting', color: 'warning' },
  reconnecting: { label: 'Reconnecting', color: 'warning' },
  offline: { label: 'Offline', color: 'down' },
};

export function ConnectionBadge() {
  const colors = useColors();
  const { label, color } = APPEARANCE[useConnectionStatus()];
  return (
    <View accessibilityLiveRegion="polite" style={styles.badge}>
      <View style={[styles.dot, { backgroundColor: colors[color] }]} />
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 13 },
});
