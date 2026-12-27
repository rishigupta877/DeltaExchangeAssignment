import {
  PRODUCTS,
  type Product,
  type ProductSymbol,
} from '../../config/symbols';

export type ProductTab = 'all' | 'favorites';

export function filterProducts(
  tab: ProductTab,
  search: string,
  favorites: ReadonlySet<ProductSymbol>,
): Product[] {
  const query = search.trim().toLowerCase();
  return PRODUCTS.filter(
    ({ symbol, name }) =>
      (tab === 'all' || favorites.has(symbol)) &&
      (symbol.toLowerCase().includes(query) ||
        name.toLowerCase().includes(query)),
  );
}
