import type {
  Activity,
  ActivityHistoryEntry,
  ActivityInput,
  Attachment,
  EditLock,
  InternalActivityFilters,
  Paginated,
  PublicActivityFilters,
  ReviewDecision,
  User,
} from '@/types'
import { apiRequest } from './api'
import { ApiError } from './http'

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024
export const MAX_TOTAL_ATTACHMENT_BYTES = 100 * 1024 * 1024

type Actor = Pick<User, 'id' | 'name'>

function buildQuery(params: Record<string, string | string[] | number[] | boolean | undefined>) {
  const qs = new URLSearchParams()
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === '') continue
    if (Array.isArray(val)) {
      if (val.length) qs.set(key, val.join(','))
    } else {
      qs.set(key, String(val))
    }
  }
  const str = qs.toString()
  return str ? `?${str}` : ''
}

export const activitiesService = {
  listPublic(filters: PublicActivityFilters = {}): Promise<Paginated<Activity>> {
    const query = buildQuery({
      isPublic: true,
      search: filters.search,
      types: filters.types,
      subjects: filters.subjects,
      schoolLevels: filters.schoolLevels,
      durationMinutes: filters.durationMinutes,
      pillars: filters.pillars,
    })
    return apiRequest<Paginated<Activity>>(`/activities${query}`)
  },

  listInternal(filters: InternalActivityFilters = {}): Promise<Paginated<Activity>> {
    const query = buildQuery({
      search: filters.search,
      types: filters.types,
      subjects: filters.subjects,
      schoolLevels: filters.schoolLevels,
      statuses: filters.statuses,
      durationMinutes: filters.durationMinutes,
      pillars: filters.pillars,
    })
    return apiRequest<Paginated<Activity>>(`/activities${query}`)
  },

  getById(id: string): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}`)
  },

  createDraft(data: ActivityInput, author: Actor): Promise<Activity> {
    return apiRequest<Activity>('/activities', {
      method: 'POST',
      body: JSON.stringify({ data, author }),
    })
  },

  updateActivity(id: string, data: ActivityInput, actor: Actor): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ data, actor }),
    })
  },

  submitForReview(id: string, actor: Actor): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ actor }),
    })
  },

  reviewActivity(
    id: string,
    decision: ReviewDecision,
    reviewer: Actor,
    notes?: string,
    fieldComments?: Record<string, string>,
  ): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reviewer, notes, fieldComments }),
    })
  },

  unpublish(id: string, actor: Actor): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}/unpublish`, {
      method: 'POST',
      body: JSON.stringify({ actor }),
    })
  },

  archive(id: string, actor: Actor): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify({ actor }),
    })
  },

  reactivate(id: string, actor: Actor): Promise<Activity> {
    return apiRequest<Activity>(`/activities/${id}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({ actor }),
    })
  },

  /** Executa DELETE FROM Atividade real no PostgreSQL. */
  softDelete(id: string, _actor: Actor): Promise<void> {
    return apiRequest<void>(`/activities/${id}`, { method: 'DELETE' })
  },

  getHistory(id: string): Promise<ActivityHistoryEntry[]> {
    return apiRequest<ActivityHistoryEntry[]>(`/activities/${id}/history`)
  },

  async acquireEditLock(id: string, actor: Actor): Promise<EditLock> {
    return {
      activityId: id,
      lockedById: actor.id,
      lockedByName: actor.name,
      lockedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    }
  },

  async releaseEditLock(): Promise<void> {
    return undefined
  },

  async uploadAttachment(_id: string, file: File): Promise<Attachment> {
    return {
      id: `local-${Date.now()}`,
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type,
      url: '',
      uploadedAt: new Date().toISOString(),
    }
  },

  async downloadAttachment(): Promise<{ url: string; fileName: string }> {
    throw new ApiError(404, 'NO_ATTACHMENTS', 'Tabela de anexos simplificada fora do escopo do banco.')
  },

  async downloadAllZip(): Promise<{ url: string; fileName: string }> {
    throw new ApiError(404, 'NO_ATTACHMENTS', 'Tabela de anexos simplificada fora do escopo do banco.')
  },
}

export default activitiesService