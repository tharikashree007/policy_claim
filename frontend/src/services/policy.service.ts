import { api } from './axios';
import type { Policy, PolicyAnalysis } from '@/types';

export const policyService = {
  async getPolicies(): Promise<Policy[]> {
    const { data } = await api.get<Policy[]>('/api/policies');
    return data;
  },

  async getPolicy(policyId: string): Promise<Policy> {
    const { data } = await api.get<Policy>(`/api/policies/${policyId}`);
    return data;
  },

  async createPolicy(payload: Partial<Policy>): Promise<Policy> {
    const { data } = await api.post<Policy>('/api/policies', payload);
    return data;
  },

  async updatePolicy(policyId: string, payload: Partial<Policy>): Promise<Policy> {
    const { data } = await api.patch<Policy>(`/api/policies/${policyId}`, payload);
    return data;
  },

  async deletePolicy(policyId: string): Promise<void> {
    await api.delete(`/api/policies/${policyId}`);
  },

  async analyzePolicy(policyId: string): Promise<Policy> {
    const { data } = await api.post<Policy>(`/api/policies/${policyId}/analyze`);
    return data;
  },
};
