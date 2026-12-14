import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Les jetons d'accès vont dans le trousseau (Keychain iOS / Keystore Android).
// Le reste (réglages, état non sensible) dans AsyncStorage.

const secureAvailable = Platform.OS !== 'web';

export async function getSecret(key: string): Promise<string | null> {
  if (secureAvailable) return SecureStore.getItemAsync(key);
  return AsyncStorage.getItem(`secret:${key}`);
}

export async function setSecret(key: string, value: string | null): Promise<void> {
  if (value === null) {
    if (secureAvailable) await SecureStore.deleteItemAsync(key);
    else await AsyncStorage.removeItem(`secret:${key}`);
    return;
  }
  if (secureAvailable) await SecureStore.setItemAsync(key, value);
  else await AsyncStorage.setItem(`secret:${key}`, value);
}

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export async function setJSON(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}
