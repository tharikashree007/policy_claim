import { api } from './axios';
import type { Claim, ClaimAnalysis, RejectionAnalysis, AccidentReport } from '@/types';

export const claimService = {
  async getClaims(policyId?: string): Promise<Claim[]> {
    const params = policyId ? { policy_id: policyId } : undefined;
    const { data } = await api.get<Claim[]>('/api/claims', { params });
    return data;
  },

  async getClaim(claimId: string): Promise<Claim> {
    const { data } = await api.get<Claim>(`/api/claims/${claimId}`);
    return data;
  },

  async createClaim(policyId: string, payload: Partial<Claim>): Promise<Claim> {
    const { data } = await api.post<Claim>('/api/claims', { ...payload, policy_id: policyId });
    return data;
  },

  async updateClaimStatus(claimId: string, status: string): Promise<Claim> {
    const { data } = await api.patch<Claim>(`/api/claims/${claimId}/status`, { status });
    return data;
  },

  async analyzeAccident(claimId: string, report: Partial<AccidentReport> & { language?: string }): Promise<ClaimAnalysis> {
    const { data } = await api.post<ClaimAnalysis>('/api/claims/analyze-accident', {
      claim_id: claimId,
      ...report,
    });
    return data;
  },

  async analyzeRejection(claimId: string, sessionId: string): Promise<RejectionAnalysis> {
    const { data } = await api.post<RejectionAnalysis>('/api/claims/analyze-rejection', {
      claim_id: claimId,
      session_id: sessionId,
    });
    return data;
  },

  async uploadClaimDocument(claimId: string, docType: string, file: File): Promise<void> {
    const form = new FormData();
    form.append('file', file);
    form.append('doc_type', docType);
    await api.post(`/api/claims/${claimId}/documents`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
