import type { AppNotification } from '@/types'
import { apiRequest } from './api'

export const notificationsService = {
  listNotifications(userId: string): Promise<AppNotification[]> {
    return apiRequest<AppNotification[]>(`/notifications?userId=${encodeURIComponent(userId)}`)
  },

  markAsRead(id: string): Promise<AppNotification> {
    return apiRequest<AppNotification>(`/notifications/${id}/read`, { method: 'PATCH' })
  },

  markAllAsRead(userId: string): Promise<void> {
    return apiRequest<void>('/notifications/read-all', {
      method: 'PATCH',
      body: JSON.stringify({ userId }),
    })
  },

  /** Executa DELETE FROM Notificacao real no PostgreSQL para as notificações já lidas. */
  deleteRead(userId: string): Promise<{ deleted: number }> {
    return apiRequest<{ deleted: number }>(`/notifications/read?userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    })
  },
}

export default notificationsService
