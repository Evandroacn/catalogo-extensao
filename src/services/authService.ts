import type { AuthSession, User } from '@/types'
import { apiRequest } from './api'
import { ApiError } from './http'

const DEMO_USERS: Record<'admin' | 'bolsista', User> = {
  admin: {
    id: '1',
    name: 'Profa. Mara Franklin Bonates',
    email: 'mara.franklin@ufc.br',
    role: 'admin',
    phone: '(85) 99218-4887',
    matricula: '100001',
    active: true,
    joinedAt: new Date().toISOString(),
  },
  bolsista: {
    id: '2',
    name: 'Francisco Ulisses Silva',
    email: 'ulisses.silva@ufc.br',
    role: 'bolsista',
    phone: '(85) 99123-4567',
    matricula: '512345',
    active: true,
    joinedAt: new Date().toISOString(),
  },
}

export const authService = {
  login(email: string, password: string): Promise<AuthSession> {
    return apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  async logout(): Promise<void> {
    return undefined
  },

  async forgotPassword(_email: string): Promise<{ sent: true }> {
    return { sent: true }
  },

  async validateResetToken(_token: string): Promise<{ valid: true }> {
    return { valid: true }
  },

  async resetPassword(_token: string, _newPassword: string): Promise<void> {
    return undefined
  },

  async validateInviteToken(_token: string): Promise<{ email: string; name?: string; role: User['role'] }> {
    throw new ApiError(410, 'INVITE_REMOVED', 'O cadastro de membros é feito diretamente na tela de Membros.')
  },

  async completeRegistration(): Promise<AuthSession> {
    throw new ApiError(410, 'INVITE_REMOVED', 'Fluxo simplificado para cadastro direto na tabela Usuario.')
  },

  updateProfile(
    userId: string,
    data: Pick<Partial<User>, 'name' | 'avatarUrl' | 'course' | 'phone' | 'matricula'>,
  ): Promise<User> {
    return apiRequest<User>(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  changeEmail(userId: string, newEmail: string, currentPassword: string): Promise<User> {
    return apiRequest<User>(`/users/${userId}/email`, {
      method: 'PATCH',
      body: JSON.stringify({ newEmail, currentPassword }),
    })
  },

  changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    return apiRequest<void>(`/users/${userId}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  },

  getMockUserByRole(role: 'admin' | 'bolsista'): User {
    return structuredClone(DEMO_USERS[role])
  },

  getDemoCredentials() {
    return {
      admin: DEMO_USERS.admin,
      activeBolsista: DEMO_USERS.bolsista,
      inactiveBolsista: {
        id: '4',
        name: 'Rafael Lima Oliveira',
        email: 'rafael.lima@ufc.br',
        role: 'ex-bolsista' as const,
        active: false,
        joinedAt: new Date().toISOString(),
      },
      password: 'ufc2025',
    }
  },

  createDemoResetToken(): string {
    return 'demo-reset'
  },
}

export default authService