import Constants from 'expo-constants';
import { Alert, Platform, ToastAndroid } from 'react-native';
import { router } from 'expo-router';

import { deleteAuthToken, deleteAuthUser, getAuthToken } from './storage';

let isHandlingSessionExpiry = false;

/**
 * Handles automatic logout when session expires (401 / Invalid token)
 */
export async function handleSessionExpired(customMessage?: string): Promise<void> {
  if (isHandlingSessionExpiry) {
    return;
  }
  isHandlingSessionExpiry = true;

  try {
    await deleteAuthToken();
    await deleteAuthUser();
  } catch (err) {
    console.warn('[SessionExpired] Error clearing auth storage:', err);
  }

  const message = customMessage || 'Your session has expired. Please log in again to continue.';

  if (Platform.OS === 'android') {
    try {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } catch {}
  }

  try {
    Alert.alert(
      'Session Expired',
      message,
      [
        {
          text: 'Sign In',
          onPress: () => {
            try {
              router.replace('/login');
            } catch (e) {
              console.warn('[SessionExpired] Navigation failed:', e);
            }
          },
        },
      ],
      { cancelable: false }
    );
  } catch (alertErr) {
    console.warn('[SessionExpired] Alert error:', alertErr);
  }

  // Fallback timer to navigate to login even if Alert is dismissed or backgrounded
  setTimeout(() => {
    try {
      router.replace('/login');
    } catch (e) {}
    setTimeout(() => {
      isHandlingSessionExpiry = false;
    }, 2000);
  }, 500);
}

export class ApiError extends Error {
  status?: number;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function getApiBaseUrl(): string {
  let envBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envBaseUrl) {
    // Strip trailing slashes and normalize
    envBaseUrl = envBaseUrl.replace(/\/+$/, '');
    // If user provided /api/v1 in the base URL, strip it so it doesn't get doubled
    envBaseUrl = envBaseUrl.replace(/\/api\/v1$/i, '');
    return envBaseUrl;
  }

  // When testing on a physical device via Expo Go, dynamically detect Metro host IP
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:5000`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000';
  }

  return 'http://localhost:5000';
}

export function resolveMediaUrl(pathOrUrl?: string | null): string | null {
  if (!pathOrUrl) return null;
  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('data:') ||
    pathOrUrl.startsWith('file:')
  ) {
    return pathOrUrl;
  }
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function maskSensitiveData(data: unknown): unknown {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(maskSensitiveData);
  }

  const masked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes('password') ||
      lowerKey.includes('secret') ||
      lowerKey === 'token' ||
      lowerKey === 'accesstoken'
    ) {
      masked[key] = typeof value === 'string' ? '*'.repeat(Math.min(value.length, 8)) : '******';
    } else if (typeof value === 'object' && value !== null) {
      masked[key] = maskSensitiveData(value);
    } else {
      masked[key] = value;
    }
  }
  return masked;
}

export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

/**
 * Global API Client that intercepts and logs all API calls, responses, and errors
 */
export async function apiFetch<T = any>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  let url: string;

  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    url = endpoint;
  } else {
    // Ensure endpoint has single leading slash
    let cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    // Ensure endpoint starts with /api/v1
    if (!cleanEndpoint.toLowerCase().startsWith('/api/v1/')) {
      cleanEndpoint = `/api/v1${cleanEndpoint}`;
    }
    url = `${baseUrl}${cleanEndpoint}`;
  }

  const method = (options.method || 'GET').toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string>),
  };

  // Automatically attach auth token if available and not explicitly skipped
  if (!options.skipAuth && !headers.Authorization && !headers.authorization) {
    try {
      const token = await getAuthToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore token read error
    }
  }

  let parsedBodyForLogging: unknown = null;
  if (options.body && typeof options.body === 'string') {
    try {
      parsedBodyForLogging = maskSensitiveData(JSON.parse(options.body));
    } catch {
      parsedBodyForLogging = options.body;
    }
  }

  console.log(`\n🌐 ================== [GLOBAL API REQUEST] ==================`);
  console.log(`[${method}] ${url}`);
  if (headers.Authorization) {
    console.log(`Auth: Bearer ******`);
  }
  if (parsedBodyForLogging) {
    console.log(`Payload:`, JSON.stringify(parsedBodyForLogging, null, 2));
  }
  console.log(`============================================================\n`);

  const startTime = Date.now();
  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
    });
  } catch (netErr: any) {
    const elapsed = Date.now() - startTime;
    console.error(`\n❌ ================== [GLOBAL API NETWORK ERROR] ==================`);
    console.error(`[${method}] ${url} (${elapsed}ms)`);
    console.error(`Error: ${netErr?.message || 'Network request failed'}`);
    console.error(`Base URL: ${baseUrl}`);
    console.error(`Troubleshooting Tips:`);
    console.error(`1. Check if backend server is running on port 5000`);
    console.error(`2. Ensure phone and computer are connected to the same Wi-Fi`);
    console.error(`3. Check EXPO_PUBLIC_API_BASE_URL in your .env file`);
    console.error(`===================================================================\n`);

    throw new ApiError(
      `Cannot connect to server (${baseUrl}). Check if backend is running. (${netErr?.message || 'Network error'})`,
      0,
      netErr
    );
  }

  const elapsed = Date.now() - startTime;
  let responseBody: unknown = null;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      responseBody = await response.json();
    } catch (parseErr) {
      console.warn(`[API JSON Parse Error]:`, parseErr);
      responseBody = null;
    }
  } else {
    try {
      responseBody = await response.text();
    } catch {
      responseBody = null;
    }
  }

  if (!response.ok) {
    console.error(`\n❌ ================== [GLOBAL API ERROR RESPONSE] ==================`);
    console.error(`[STATUS] ${response.status} ${response.statusText} (${elapsed}ms)`);
    console.error(`[URL] ${method} ${url}`);
    console.error(`Response Body:`, typeof responseBody === 'object' ? JSON.stringify(responseBody, null, 2) : responseBody);
    console.error(`====================================================================\n`);

    const extractedMessage =
      responseBody && typeof responseBody === 'object'
        ? (responseBody as { message?: string; error?: string }).message ||
          (responseBody as { message?: string; error?: string }).error
        : undefined;

    const lowerMsg = (extractedMessage || '').toLowerCase();
    const isSessionExpired =
      response.status === 401 ||
      lowerMsg.includes('invalid or expired token') ||
      lowerMsg.includes('expired token') ||
      lowerMsg.includes('jwt expired');

    const isAuthEndpoint =
      url.includes('/login') ||
      url.includes('/register') ||
      url.includes('/forgot-password') ||
      url.includes('/reset-password');

    if (!options.skipAuth && !isAuthEndpoint && isSessionExpired) {
      console.warn('[API Interceptor] Detected expired/invalid session (401). Triggering automatic logout...');
      // Execute asynchronously so ApiError is still thrown for immediate caller handling
      handleSessionExpired(extractedMessage || 'Your session has expired. Please sign in again.');
    }

    throw new ApiError(
      extractedMessage || `Request failed with status ${response.status}`,
      response.status,
      responseBody
    );
  }

  console.log(`\n📥 ================== [GLOBAL API RESPONSE] ==================`);
  console.log(`[STATUS] ${response.status} ${response.statusText} (${elapsed}ms)`);
  console.log(`[URL] ${method} ${url}`);
  console.log(`Response Body:`, typeof responseBody === 'object' ? JSON.stringify(maskSensitiveData(responseBody), null, 2) : responseBody);
  console.log(`=============================================================\n`);

  return responseBody as T;
}

export const api = {
  get: <T = any>(endpoint: string, options?: ApiRequestOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T = any>(endpoint: string, body?: any, options?: ApiRequestOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T = any>(endpoint: string, body?: any, options?: ApiRequestOptions) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T = any>(endpoint: string, options?: ApiRequestOptions) =>
    apiFetch<T>(endpoint, { ...options, method: 'DELETE' }),

  upload: <T = any>(endpoint: string, formData: FormData, options?: ApiRequestOptions): Promise<T> => {
    const baseUrl = getApiBaseUrl();
    let url: string;

    if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
      url = endpoint;
    } else {
      let cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      if (!cleanEndpoint.toLowerCase().startsWith('/api/v1/')) {
        cleanEndpoint = `/api/v1${cleanEndpoint}`;
      }
      url = `${baseUrl}${cleanEndpoint}`;
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(options?.headers as Record<string, string>),
    };

    return new Promise<T>(async (resolve, reject) => {
      if (!options?.skipAuth && !headers.Authorization && !headers.authorization) {
        try {
          const token = await getAuthToken();
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
        } catch {
          // Ignore token read error
        }
      }

      console.log(`\n🌐 ================== [GLOBAL API UPLOAD (XHR)] ==================`);
      console.log(`[${options?.method || 'POST'}] ${url}`);
      if (headers.Authorization) {
        console.log(`Auth: Bearer ******`);
      }
      console.log(`=================================================================\n`);

      const startTime = Date.now();
      const xhr = new XMLHttpRequest();
      xhr.open(options?.method || 'POST', url);

      // Set headers (do NOT set Content-Type header so XMLHttpRequest sets the multipart boundary automatically)
      for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() !== 'content-type') {
          xhr.setRequestHeader(key, value);
        }
      }

      xhr.onload = () => {
        const elapsed = Date.now() - startTime;
        console.log(`\n📥 ================== [GLOBAL API UPLOAD RESPONSE] ==================`);
        console.log(`[STATUS] ${xhr.status} (${elapsed}ms)`);
        console.log(`[URL] ${url}`);

        let responseBody: any = null;
        try {
          responseBody = JSON.parse(xhr.responseText);
        } catch {
          responseBody = xhr.responseText;
        }

        console.log(
          `Response Body:`,
          typeof responseBody === 'object' ? JSON.stringify(maskSensitiveData(responseBody), null, 2) : responseBody
        );
        console.log(`====================================================================\n`);

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(responseBody as T);
        } else {
          const message = responseBody?.message || `Upload failed with status ${xhr.status}`;
          reject(new ApiError(message, xhr.status, responseBody));
        }
      };

      xhr.onerror = (e) => {
        const elapsed = Date.now() - startTime;
        console.error(`\n❌ ================== [GLOBAL API UPLOAD NETWORK ERROR] ==================`);
        console.error(`[POST] ${url} (${elapsed}ms)`);
        console.error(`Base URL: ${baseUrl}`);
        console.error(`=========================================================================\n`);
        reject(new ApiError(`Cannot connect to server (${baseUrl}). Check if backend is running.`, 0, e));
      };

      xhr.ontimeout = () => {
        reject(new ApiError(`Upload request timed out (${baseUrl})`, 0));
      };

      xhr.send(formData as any);
    });
  },
};
