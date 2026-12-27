import { Pressable, StyleSheet, Text } from 'react-native';
import type { ProductSymbol } from '../config/symbols';
import { toggleFavorite, useIsFavorite } from '../stores/favorites';
import { useColors } from '../stores/theme';

export function FavoriteButton({ symbol }: { symbol: ProductSymbol }) {
  const colors = useColors();
  const favorite = useIsFavorite(symbol);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Favorite ${symbol}`}
      accessibilityState={{ selected: favorite }}
      onPress={() => toggleFavorite(symbol)}
      style={styles.button}
    >
      <Text
        style={[
          styles.star,
          { color: favorite ? colors.star : colors.textMuted },
        ]}
      >
        {favorite ? '\u2605' : '\u2606'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: { fontSize: 22 },
});
