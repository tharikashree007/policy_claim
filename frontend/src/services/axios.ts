import axios from 'axios';
import { storage } from '@/utils/storage';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 90_000, // 90s — AI calls can take up to 60s (LLM + 30s rate-limit retry)
});

// ── Request interceptor — attach Bearer token ──────────────────────────────
api.interceptors.request.use((config) => {
  const token = storage.get<string>('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor — handle 401 globally ────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      storage.remove('access_token');
      window.location.href = '/auth/login';
    }
    return Promise.reject(error);
  },
);
