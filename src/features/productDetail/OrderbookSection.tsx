import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ORDERBOOK_DEPTH } from '../../config/feed';
import type { Product } from '../../config/symbols';
import { useOrderbook } from '../../hooks/useMarketData';
import type { BookLevel } from '../../services/ws/types';
import { useColors } from '../../stores/theme';
import { EMPTY, formatNumber } from '../../utils/format';
import { sectionStyles } from './sectionStyles';

const ROW_HEIGHT = 24;
const ROWS = Array.from({ length: ORDERBOOK_DEPTH }, (_, index) => index);

type Props = { product: Product; active: boolean };

export function OrderbookSection({ product, active }: Props) {
  const colors = useColors();
  const book = useOrderbook(product.symbol, active);
  const { precision } = product;

  const renderSide = (side: 'bid' | 'ask', levels: BookLevel[] | undefined) =>
    // Always the same number of rows, so a thin book cannot move the layout.
    ROWS.map(index => {
      const level = levels?.[index];
      return (
        <LevelRow
          key={index}
          side={side}
          price={level ? formatNumber(level.price, precision) : EMPTY}
          size={level ? level.size.toFixed(3) : EMPTY}
          depth={level && book?.maxTotal ? level.total / book.maxTotal : 0}
        />
      );
    });

  const spread =
    book && book.spread !== null && book.spreadPercent !== null
      ? `${formatNumber(book.spread, precision)} (${book.spreadPercent.toFixed(
          3,
        )}%)`
      : EMPTY;

  return (
    <View style={sectionStyles.section}>
      <View style={sectionStyles.header}>
        <Text style={[sectionStyles.title, { color: colors.text }]}>
          Orderbook
        </Text>
        <Text style={[styles.spread, { color: colors.textMuted }]}>
          Spread {spread}
        </Text>
      </View>
      <View style={styles.columns}>
        <View style={styles.side}>
          <SideHeader left="Size" right="Bid" />
          {renderSide('bid', book?.bids)}
        </View>
        <View style={styles.side}>
          <SideHeader left="Ask" right="Size" />
          {renderSide('ask', book?.asks)}
        </View>
      </View>
    </View>
  );
}

function SideHeader({ left, right }: { left: string; right: string }) {
  const { textMuted } = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.heading, { color: textMuted }]}>{left}</Text>
      <Text style={[styles.heading, { color: textMuted }]}>{right}</Text>
    </View>
  );
}

type LevelProps = {
  side: 'bid' | 'ask';
  price: string;
  size: string;
  /** Cumulative size as a fraction of the deepest level shown. */
  depth: number;
};

/** Takes plain values, so a level that did not change is not re-rendered. */
const LevelRow = memo(function LevelRowView({
  side,
  price,
  size,
  depth,
}: LevelProps) {
  const colors = useColors();
  const isBid = side === 'bid';
  const priceText = (
    <Text style={[styles.cell, { color: isBid ? colors.up : colors.down }]}>
      {price}
    </Text>
  );
  const sizeText = (
    <Text style={[styles.cell, { color: colors.text }]}>{size}</Text>
  );
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.depth,
          isBid ? styles.fromRight : styles.fromLeft,
          {
            backgroundColor: isBid ? colors.upDepth : colors.downDepth,
            // A transform, unlike a width, does not trigger layout.
            transform: [{ scaleX: depth }],
          },
        ]}
      />
      {isBid ? sizeText : priceText}
      {isBid ? priceText : sizeText}
    </View>
  );
});

const styles = StyleSheet.create({
  spread: { fontSize: 13, fontVariant: ['tabular-nums'] },
  columns: { flexDirection: 'row', gap: 8 },
  side: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: ROW_HEIGHT,
    paddingHorizontal: 6,
  },
  depth: { ...StyleSheet.absoluteFill },
  fromLeft: { transformOrigin: 'left' },
  fromRight: { transformOrigin: 'right' },
  heading: { fontSize: 12 },
  cell: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
