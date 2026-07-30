import { api } from './axios';
import type { DashboardStats, AnalyticsData } from '@/types';

export const analyticsService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const { data } = await api.get<DashboardStats>('/api/analytics/stats');
    return data;
  },

  async getAnalyticsData(): Promise<AnalyticsData> {
    const { data } = await api.get<AnalyticsData>('/api/analytics/data');
    return data;
  },
};
