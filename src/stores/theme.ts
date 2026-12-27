import { Appearance } from 'react-native';
import { palettes, type Colors, type ColorScheme } from '../theme/colors';
import { createStore, useStore } from './createStore';
import { load, save } from './storage';

const STORAGE_KEY = 'theme';

/** Follows the system setting until the user picks a theme. */
export const themeStore = createStore<ColorScheme>(
  Appearance.getColorScheme() === 'dark' ? 'dark' : 'light',
);

export async function loadTheme(): Promise<void> {
  const saved = await load(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') {
    themeStore.set(saved);
  }
}

export function toggleTheme(): void {
  const next = themeStore.get() === 'dark' ? 'light' : 'dark';
  themeStore.set(next);
  save(STORAGE_KEY, next);
}

export const useColorScheme = () => useStore(themeStore);
export const useColors = (): Colors => palettes[useColorScheme()];
