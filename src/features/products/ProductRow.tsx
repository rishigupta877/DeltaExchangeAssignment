import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FavoriteButton } from '../../components/FavoriteButton';
import type { Product, ProductSymbol } from '../../config/symbols';
import { useTicker } from '../../hooks/useMarketData';
import { useColors } from '../../stores/theme';
import {
  EMPTY,
  formatCompact,
  formatNumber,
  formatPercent,
} from '../../utils/format';

export const PRODUCT_ROW_HEIGHT = 68;

type Props = {
  product: Product;
  active: boolean;
  onPress: (symbol: ProductSymbol) => void;
};

/** Subscribes to its own ticker, so one symbol's update renders one row. */
export const ProductRow = memo(function ProductRowView({
  product,
  active,
  onPress,
}: Props) {
  const colors = useColors();
  const ticker = useTicker(product.symbol, active);
  const change = ticker?.change24h ?? null;
  const changeColor =
    change === null ? colors.textMuted : change < 0 ? colors.down : colors.up;

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <FavoriteButton symbol={product.symbol} />
      <Pressable
        accessibilityRole="button"
        onPress={() => onPress(product.symbol)}
        style={styles.main}
      >
        <View style={styles.name}>
          <Text style={[styles.primary, { color: colors.text }]}>
            {product.symbol}
          </Text>
          <Text style={[styles.secondary, { color: colors.textMuted }]}>
            {product.name}
          </Text>
        </View>
        <View style={styles.numbers}>
          <Text style={[styles.primary, styles.digits, { color: colors.text }]}>
            {ticker ? formatNumber(ticker.last, product.precision) : EMPTY}
          </Text>
          <Text
            style={[
              styles.secondary,
              styles.digits,
              { color: colors.textMuted },
            ]}
          >
            Vol {ticker ? formatCompact(ticker.volume) : EMPTY}
          </Text>
        </View>
        <Text style={[styles.change, styles.digits, { color: changeColor }]}>
          {change === null ? EMPTY : formatPercent(change)}
        </Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: PRODUCT_ROW_HEIGHT,
    paddingLeft: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingRight: 16,
  },
  name: { flex: 1, gap: 2 },
  numbers: { alignItems: 'flex-end', gap: 2 },
  primary: { fontSize: 16, fontWeight: '600' },
  secondary: { fontSize: 13 },
  change: { width: 76, textAlign: 'right', fontSize: 15, fontWeight: '600' },
  digits: { fontVariant: ['tabular-nums'] },
});
