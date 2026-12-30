import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { User } from '@/types';

const TOKEN_KEY = 'traffic_ai_jwt';
const USER_KEY = 'traffic_ai_user';

async function saveSecure(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function readSecure(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecure(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

interface AuthState {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  setSession: (token: string, user: User) => Promise<void>;
  clearSession: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,

  setSession: async (token, user) => {
    await saveSecure(TOKEN_KEY, token);
    await saveSecure(USER_KEY, JSON.stringify(user));
    set({ token, user, hydrated: true });
  },

  clearSession: async () => {
    await deleteSecure(TOKEN_KEY);
    await deleteSecure(USER_KEY);
    set({ token: null, user: null, hydrated: true });
  },

  hydrate: async () => {
    try {
      const [token, userJson] = await Promise.all([
        readSecure(TOKEN_KEY),
        readSecure(USER_KEY),
      ]);
      const user = userJson ? (JSON.parse(userJson) as User) : null;
      set({ token, user, hydrated: true });
    } catch {
      set({ token: null, user: null, hydrated: true });
    }
  },
}));
