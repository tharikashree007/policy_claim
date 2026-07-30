import { api } from './axios';
import type { TimelineEvent } from '@/types';

export const timelineService = {
  async getTimeline(policyId?: string): Promise<TimelineEvent[]> {
    const params = policyId ? { policy_id: policyId } : undefined;
    const { data } = await api.get<TimelineEvent[]>('/api/timeline', { params });
    return data;
  },
};
