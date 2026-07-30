import { api } from './axios';
import type { LegalNotice } from '@/types';

export const legalService = {
  async getNotices(policyId?: string): Promise<LegalNotice[]> {
    const params = policyId ? { policy_id: policyId } : undefined;
    const { data } = await api.get<LegalNotice[]>('/api/legal-notices', { params });
    return data;
  },

  async getNotice(noticeId: string): Promise<LegalNotice> {
    const { data } = await api.get<LegalNotice>(`/api/legal-notices/${noticeId}`);
    return data;
  },

  async analyzeNotice(sessionId: string, noticeType: string): Promise<LegalNotice> {
    const { data } = await api.post<LegalNotice>('/api/legal-notices/analyze', {
      session_id: sessionId,
      notice_type: noticeType,
    });
    return data;
  },

  async uploadNotice(file: File, noticeType: string, policyId?: string): Promise<LegalNotice> {
    const form = new FormData();
    form.append('file', file);
    form.append('notice_type', noticeType);
    if (policyId) form.append('policy_id', policyId);
    const { data } = await api.post<LegalNotice>('/api/legal-notices/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};
