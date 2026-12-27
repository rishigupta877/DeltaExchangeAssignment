import { memo, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MAX_TRADES } from '../../config/feed';
import type { Product } from '../../config/symbols';
import { useTrades } from '../../hooks/useMarketData';
import type { Trade, TradeFeed } from '../../services/ws/types';
import { useColors } from '../../stores/theme';
import { EMPTY, formatNumber, formatTime } from '../../utils/format';
import { sectionStyles } from './sectionStyles';

const ROW_HEIGHT = 24;
const HIGHLIGHT_MS = 400;
const ROWS = Array.from({ length: MAX_TRADES }, (_, index) => index);

type Props = { product: Product; active: boolean };

export function TradesSection({ product, active }: Props) {
  const colors = useColors();
  const feed = useTrades(product.symbol, active);

  return (
    <View style={sectionStyles.section}>
      <View style={sectionStyles.header}>
        <Text style={[sectionStyles.title, { color: colors.text }]}>
          Recent trades
        </Text>
      </View>
      <View style={styles.row}>
        {['Price', 'Size', 'Side', 'Time'].map((label, index) => (
          <Text
            key={label}
            style={[
              styles.cell,
              index > 0 && styles.right,
              { color: colors.textMuted },
            ]}
          >
            {label}
          </Text>
        ))}
      </View>
      <View>
        <NewTradesHighlight feed={feed} />
        {/* Keyed by position: rows are reused rather than created and removed. */}
        {ROWS.map(index => (
          <TradeRow
            key={index}
            trade={feed?.trades[index]}
            precision={product.precision}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * One fading view behind all the new rows. New trades always arrive at the
 * top, so this replaces up to 30 separate row animations. The fade runs on
 * the UI thread and is skipped when the system asks for reduced motion.
 */
function NewTradesHighlight({ feed }: { feed: TradeFeed | undefined }) {
  const { accent } = useColors();
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (feed) {
      opacity.set(0.16);
      opacity.set(withTiming(0, { duration: HIGHLIGHT_MS }));
    }
  }, [feed, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      style={[
        styles.highlight,
        {
          backgroundColor: accent,
          height: (feed?.newCount ?? 0) * ROW_HEIGHT,
        },
        animatedStyle,
      ]}
    />
  );
}

type RowProps = { trade: Trade | undefined; precision: number };

const TradeRow = memo(function TradeRowView({ trade, precision }: RowProps) {
  const colors = useColors();
  const isBuy = trade?.side === 'buy';
  const sideColor = isBuy ? colors.up : colors.down;
  return (
    <View style={styles.row}>
      <Text style={[styles.cell, { color: sideColor }]}>
        {trade ? formatNumber(trade.price, precision) : EMPTY}
      </Text>
      <Text style={[styles.cell, styles.right, { color: colors.text }]}>
        {trade ? trade.size : EMPTY}
      </Text>
      <Text style={[styles.cell, styles.right, { color: sideColor }]}>
        {trade ? (isBuy ? 'Buy' : 'Sell') : EMPTY}
      </Text>
      <Text style={[styles.cell, styles.right, { color: colors.textMuted }]}>
        {trade ? formatTime(trade.time) : EMPTY}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: ROW_HEIGHT },
  cell: { flex: 1, fontSize: 13, fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0 },
});
