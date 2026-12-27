import { StyleSheet, Text, View } from 'react-native';
import { REFRESH_MS } from '../../config/feed';
import type { Product } from '../../config/symbols';
import { useTicker } from '../../hooks/useMarketData';
import { useColors } from '../../stores/theme';
import {
  EMPTY,
  formatCompact,
  formatNumber,
  formatPercent,
} from '../../utils/format';

type Props = { product: Product; active: boolean };

export function TickerSection({ product, active }: Props) {
  const colors = useColors();
  const ticker = useTicker(product.symbol, active, REFRESH_MS.detailTicker);
  const price = (value: number | undefined) =>
    value === undefined ? EMPTY : formatNumber(value, product.precision);
  const change = ticker?.change24h ?? null;

  const stats: [label: string, value: string][] = [
    ['Mark price', price(ticker?.mark)],
    ['24h volume', ticker ? formatCompact(ticker.volume) : EMPTY],
    ['24h high', price(ticker?.high)],
    ['24h low', price(ticker?.low)],
    ['Funding rate', ticker ? formatPercent(ticker.fundingRate, 4) : EMPTY],
  ];

  return (
    <View style={styles.section}>
      <View style={styles.headline}>
        <Text style={[styles.last, { color: colors.text }]}>
          {price(ticker?.last)}
        </Text>
        <Text
          style={[
            styles.change,
            {
              color:
                change === null
                  ? colors.textMuted
                  : change < 0
                  ? colors.down
                  : colors.up,
            },
          ]}
        >
          {change === null ? EMPTY : formatPercent(change)}
        </Text>
      </View>
      <View style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {label}
            </Text>
            <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  headline: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  last: { fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  change: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  stat: { width: '33.33%', gap: 2 },
  label: { fontSize: 12 },
  value: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
