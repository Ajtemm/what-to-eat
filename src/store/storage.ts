import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** Shared persistent storage for all zustand stores. */
export const persistStorage = createJSONStorage(() => AsyncStorage);

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
