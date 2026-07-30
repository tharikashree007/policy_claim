import { api } from './axios';
import type { User } from '@/types';

// ── Exact shapes the backend returns ─────────────────────────────────────────

interface BackendTokenResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  email: string;
}

interface BackendUserResponse {
  user_id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
}

// Map backend UserResponse → our User shape
function mapUser(r: BackendUserResponse): User {
  return {
    id: r.user_id,
    email: r.email,
    full_name: r.full_name ?? '',
    created_at: new Date().toISOString(),
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

export const authService = {
  /**
   * POST /auth/login — backend expects JSON { email, password }
   * Returns access_token directly so AuthContext can store it.
   */
  async login(credentials: { email: string; password: string }): Promise<string> {
    const { data } = await api.post<BackendTokenResponse>('/auth/login', {
      email: credentials.email,
      password: credentials.password,
    });
    return data.access_token;
  },

  /**
   * POST /auth/register — backend expects JSON { email, password, full_name }
   * Returns access_token directly.
   */
  async register(payload: { email: string; password: string; full_name: string }): Promise<string> {
    const { data } = await api.post<BackendTokenResponse>('/auth/register', {
      email: payload.email,
      password: payload.password,
      full_name: payload.full_name,
    });
    return data.access_token;
  },

  /**
   * GET /auth/me — returns current user profile mapped to our User type.
   */
  async me(): Promise<User> {
    const { data } = await api.get<BackendUserResponse>('/auth/me');
    return mapUser(data);
  },

  /**
   * POST /auth/logout — best-effort, backend is stateless.
   */
  async logout(): Promise<void> {
    await api.post('/auth/logout').catch(() => { /* stateless — ignore errors */ });
  },
};
