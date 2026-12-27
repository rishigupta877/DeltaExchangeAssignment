import { createAsyncStorage } from '@react-native-async-storage/async-storage';

const storage = createAsyncStorage('crypto-price-tracker');

/** Returns null when nothing is saved or the saved value is unreadable. */
export async function load(key: string): Promise<unknown> {
  try {
    const raw = await storage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function save(key: string, value: unknown): void {
  storage.setItem(key, JSON.stringify(value)).catch(error => {
    console.warn(`Could not save ${key}`, error);
  });
}
