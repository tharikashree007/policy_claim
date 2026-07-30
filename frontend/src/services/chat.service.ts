import { api } from './axios';
import type { Language } from '@/types';
import { storage } from '@/utils/storage';

// ── Exact backend shapes ──────────────────────────────────────────────────────

export interface BackendChunk {
  text: string;
  page?: number;
  chunk_index?: number;
  similarity?: number;
}

export interface BackendChatResponse {
  success: boolean;
  response: string;
  retrieved_chunks: BackendChunk[];
  session_id: string;
}

export interface BackendMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  retrieved_chunks: BackendChunk[] | null;
  created_at: string;
}

export interface BackendSessionHistory {
  session_id: string;
  messages: BackendMessage[];
  created_at: string;
  updated_at: string;
}

// ── Service ───────────────────────────────────────────────────────────────────

export const chatService = {
  /**
   * POST /api/new-session — create a new chat session
   */
  async createSession(): Promise<string> {
    const { data } = await api.post<{ session_id: string }>('/api/new-session');
    return data.session_id;
  },

  /**
   * POST /api/chat — send a message, get AI response
   * @param query    The user's question
   * @param sessionId  Existing session id (or undefined to auto-create)
   * @param language   'en' | 'ta'
   */
  async sendMessage(
    query: string,
    sessionId: string | undefined,
    language: Language = (storage.get<Language>('language') ?? 'en'),
  ): Promise<BackendChatResponse> {
    const { data } = await api.post<BackendChatResponse>('/api/chat', {
      query,
      session_id: sessionId ?? null,
      language,
    });
    return data;
  },

  /**
   * GET /api/session/{id} — full message history for a session
   */
  async getSessionHistory(sessionId: string): Promise<BackendSessionHistory> {
    const { data } = await api.get<BackendSessionHistory>(`/api/session/${sessionId}`);
    return data;
  },

  /**
   * DELETE /api/session/{id} — delete a session
   */
  async deleteSession(sessionId: string): Promise<void> {
    await api.delete(`/api/session/${sessionId}`);
  },
};
