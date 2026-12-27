import { useSyncExternalStore } from 'react';
import { PRODUCTS, type ProductSymbol } from '../config/symbols';
import { createStore } from './createStore';
import { load, save } from './storage';

const STORAGE_KEY = 'favorites';

export const favoritesStore = createStore<ReadonlySet<ProductSymbol>>(
  new Set(),
);

export async function loadFavorites(): Promise<void> {
  const saved = await load(STORAGE_KEY);
  if (Array.isArray(saved)) {
    // Drops anything that is no longer a listed product.
    const known = PRODUCTS.map(({ symbol }) => symbol);
    favoritesStore.set(new Set(known.filter(symbol => saved.includes(symbol))));
  }
}

export function toggleFavorite(symbol: ProductSymbol): void {
  const next = new Set(favoritesStore.get());
  if (!next.delete(symbol)) {
    next.add(symbol);
  }
  favoritesStore.set(next);
  save(STORAGE_KEY, [...next]);
}

/** Re-renders only when this symbol's own state changes. */
export function useIsFavorite(symbol: ProductSymbol): boolean {
  return useSyncExternalStore(favoritesStore.subscribe, () =>
    favoritesStore.get().has(symbol),
  );
}
