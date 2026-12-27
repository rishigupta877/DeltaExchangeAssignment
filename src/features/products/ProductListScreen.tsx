import { useIsFocused } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionBadge } from '../../components/ConnectionBadge';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { Product, ProductSymbol } from '../../config/symbols';
import { useConnectionStatus } from '../../hooks/useMarketData';
import type { ScreenProps } from '../../navigation';
import { useStore } from '../../stores/createStore';
import { favoritesStore } from '../../stores/favorites';
import { toggleTheme, useColors, useColorScheme } from '../../stores/theme';
import { StressControls } from '../stressTest/StressControls';
import { filterProducts, type ProductTab } from './filterProducts';
import { PRODUCT_ROW_HEIGHT, ProductRow } from './ProductRow';

const TABS: { value: ProductTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
];

export function ProductListScreen({ navigation }: ScreenProps<'Products'>) {
  const colors = useColors();
  const scheme = useColorScheme();
  const { bottom } = useSafeAreaInsets();
  // This screen stays mounted under the detail screen, so focus decides
  // whether its streams run.
  const focused = useIsFocused();
  const live = useConnectionStatus() === 'live';
  const favorites = useStore(favoritesStore);
  const [tab, setTab] = useState<ProductTab>('all');
  const [search, setSearch] = useState('');

  const products = useMemo(
    () => filterProducts(tab, search, favorites),
    [tab, search, favorites],
  );
  const openDetail = useCallback(
    (symbol: ProductSymbol) => navigation.navigate('ProductDetail', { symbol }),
    [navigation],
  );
  const renderItem = useCallback<ListRenderItem<Product>>(
    ({ item }) => (
      <ProductRow product={item} active={focused} onPress={openDetail} />
    ),
    [focused, openDetail],
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          Markets
        </Text>
        <ConnectionBadge />
        <Pressable
          accessibilityRole="button"
          onPress={toggleTheme}
          style={styles.themeButton}
        >
          <Text style={[styles.themeLabel, { color: colors.accent }]}>
            {scheme === 'dark' ? 'Light mode' : 'Dark mode'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.filters}>
        <TextInput
          accessibilityLabel="Search products"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          onChangeText={setSearch}
          placeholder="Search by name or symbol"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.search,
            { backgroundColor: colors.surface, color: colors.text },
          ]}
          value={search}
        />
        <SegmentedControl options={TABS} value={tab} onChange={setTab} />
      </View>
      <FlatList
        contentContainerStyle={{ paddingBottom: bottom }}
        data={products}
        getItemLayout={getItemLayout}
        keyboardShouldPersistTaps="handled"
        keyExtractor={keyExtractor}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted }]}>
            {tab === 'favorites' && favorites.size === 0
              ? 'Tap a star to add a favorite.'
              : 'No matching products.'}
          </Text>
        }
        ListFooterComponent={StressControls}
        renderItem={renderItem}
        style={live ? undefined : styles.stale}
      />
    </View>
  );
}

const keyExtractor = ({ symbol }: Product) => symbol;
const getItemLayout = (_: unknown, index: number) => ({
  length: PRODUCT_ROW_HEIGHT,
  offset: PRODUCT_ROW_HEIGHT * index,
  index,
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  title: { flexGrow: 1, fontSize: 26, fontWeight: '700' },
  themeButton: { minHeight: 44, justifyContent: 'center' },
  themeLabel: { fontSize: 14, fontWeight: '600' },
  filters: { gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  search: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  empty: { padding: 32, textAlign: 'center', fontSize: 15 },
  stale: { opacity: 0.5 },
});
