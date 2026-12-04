import { api, ApiError, getApiBaseUrl } from './api';

// Export ApiError as AuthRequestError for full backward compatibility
export { ApiError as AuthRequestError, getApiBaseUrl };

export type AuthUser = {
  id?: number;
  email?: string;
  name?: string;
  lname?: string;
  role?: string;
  mobilno?: string;
  profileImage?: string;
  status?: string;
  [key: string]: unknown;
};

export type LoginResult = {
  status: boolean;
  token: string;
  user: AuthUser | null;
  message?: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  projectId?: number;
};

/**
 * Log in user using global API client
 */
export async function loginUser(payload: LoginPayload): Promise<LoginResult> {
  const result = await api.post<LoginResult>('/api/v1/login', payload, { skipAuth: true });
  return result;
}

/**
 * Register user using global API client
 */
export async function registerUser(payload: RegisterPayload): Promise<LoginResult> {
  const result = await api.post<LoginResult>('/api/v1/register', payload, { skipAuth: true });
  return result;
}

/**
 * Fetch current user profile from /api/v1/profile/me (validates session token)
 */
export async function getMyProfile(): Promise<{ status: boolean; user?: AuthUser; [key: string]: unknown }> {
  return api.get('/profile/me');
}

/**
 * Update user profile details
 */
export async function updateProfile(data: Partial<AuthUser>): Promise<{ status: boolean; message?: string; user?: AuthUser }> {
  return api.put('/profile/me', data);
}

/**
 * Upload captured / selected avatar to backend
 */
export async function uploadAvatar(imageUri: string): Promise<{ status: boolean; message?: string; user?: AuthUser; profileImage?: string }> {
  const formData = new FormData();
  const filename = imageUri.split('/').pop() || `avatar_${Date.now()}.jpg`;
  const match = /\.(\w+)$/.exec(filename);
  const ext = match ? match[1].toLowerCase() : 'jpg';
  const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  // @ts-ignore: React Native FormData file specification
  formData.append('profileImage', {
    uri: imageUri,
    name: filename,
    type: mimeType,
  });

  return api.upload('/profile/me/avatar', formData);
}

/**
 * Explicit logout helper
 */
export async function logoutUser(): Promise<void> {
  const { deleteAuthToken, deleteAuthUser } = await import('./storage');
  await deleteAuthToken();
  await deleteAuthUser();
}

export { handleSessionExpired, resolveMediaUrl } from './api';



