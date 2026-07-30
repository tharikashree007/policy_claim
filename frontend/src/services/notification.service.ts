import { api } from './axios';
import type { Notification } from '@/types';

export const notificationService = {
  async getNotifications(): Promise<Notification[]> {
    const { data } = await api.get<Notification[]>('/api/notifications');
    return data;
  },

  async markRead(notificationId: string): Promise<void> {
    await api.patch(`/api/notifications/${notificationId}/read`);
  },

  async markAllRead(): Promise<void> {
    await api.post('/api/notifications/mark-all-read');
  },
};
