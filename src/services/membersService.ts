import type { User, UserRole } from '@/types'
import { apiRequest } from './api'

export interface MemberFilters {
  search?: string
  roles?: UserRole[]
  active?: boolean
}

export const membersService = {
  listMembers(filters: MemberFilters = {}): Promise<User[]> {
    const qs = new URLSearchParams()
    if (filters.search?.trim()) qs.set('search', filters.search.trim())
    if (filters.active !== undefined) qs.set('active', String(filters.active))
    const query = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<User[]>(`/members${query}`)
  },

  createMember(data: { name: string; email: string; matricula?: string; phone?: string; password?: string }): Promise<User> {
    return apiRequest<User>('/members', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  toggleMemberStatus(memberId: string): Promise<User> {
    return apiRequest<User>(`/members/${memberId}/status`, { method: 'PATCH' })
  },

  deleteMember(memberId: string): Promise<void> {
    return apiRequest<void>(`/members/${memberId}`, { method: 'DELETE' })
  },
}

export default membersService