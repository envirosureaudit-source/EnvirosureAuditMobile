import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const AUTH_TOKEN_KEY = 'auth.token';
const AUTH_USER_KEY = 'auth.user';

export async function saveAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
}

export async function getAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    }
    return null;
  }
  return SecureStore.getItemAsync(AUTH_TOKEN_KEY);
}

export async function deleteAuthToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
}

export async function saveAuthUser(user: Record<string, unknown>): Promise<void> {
  const serialized = JSON.stringify(user);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTH_USER_KEY, serialized);
    }
    return;
  }
  await SecureStore.setItemAsync(AUTH_USER_KEY, serialized);
}

export async function getAuthUser(): Promise<Record<string, unknown> | null> {
  let raw: string | null = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(AUTH_USER_KEY);
    }
  } else {
    raw = await SecureStore.getItemAsync(AUTH_USER_KEY);
  }

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteAuthUser(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_USER_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(AUTH_USER_KEY);
}