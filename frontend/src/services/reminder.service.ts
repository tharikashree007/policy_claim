import { api } from './axios';
import type { Reminder } from '@/types';

export const reminderService = {
  async getReminders(): Promise<Reminder[]> {
    const { data } = await api.get<Reminder[]>('/api/reminders');
    return data;
  },

  async dismissReminder(reminderId: string): Promise<void> {
    await api.patch(`/api/reminders/${reminderId}/dismiss`);
  },

  async markRead(reminderId: string): Promise<void> {
    await api.patch(`/api/reminders/${reminderId}/read`);
  },
};
