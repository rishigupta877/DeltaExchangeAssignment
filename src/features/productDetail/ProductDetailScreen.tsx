import { useIsFocused } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionBadge } from '../../components/ConnectionBadge';
import { FavoriteButton } from '../../components/FavoriteButton';
import { PRODUCTS } from '../../config/symbols';
import { useConnectionStatus } from '../../hooks/useMarketData';
import type { ScreenProps } from '../../navigation';
import { useColors } from '../../stores/theme';
import { StressControls } from '../stressTest/StressControls';
import { OrderbookSection } from './OrderbookSection';
import { TickerSection } from './TickerSection';
import { TradesSection } from './TradesSection';
import { usePauseTradesOnScroll } from './usePauseTradesOnScroll';

/** Each section subscribes to its own stream, so none re-renders another. */
export function ProductDetailScreen({
  navigation,
  route,
}: ScreenProps<'ProductDetail'>) {
  const { symbol } = route.params;
  const product = PRODUCTS.find(item => item.symbol === symbol)!;
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const live = useConnectionStatus() === 'live';
  const scrollHandlers = usePauseTradesOnScroll(symbol);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={navigation.goBack}
          style={styles.back}
        >
          <Text style={[styles.backIcon, { color: colors.accent }]}>
            {'\u2039'}
          </Text>
        </Pressable>
        <View style={styles.name}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {product.symbol}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {product.name}
          </Text>
        </View>
        <ConnectionBadge />
        <FavoriteButton symbol={symbol} />
      </View>
      <ScrollView
        {...scrollHandlers}
        contentContainerStyle={{ paddingBottom: bottom }}
        style={live ? undefined : styles.stale}
      >
        <TickerSection product={product} active={focused} />
        <OrderbookSection product={product} active={focused} />
        <StressControls />
        <TradesSection product={product} active={focused} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 4,
    paddingVertical: 4,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { fontSize: 34, lineHeight: 38 },
  name: { flex: 1 },
  title: { fontSize: 18, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  stale: { opacity: 0.5 },
});
