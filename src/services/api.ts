import { ApiError } from './http'

export const API_BASE = 'http://localhost:3001/api'

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : undefined
  if (!res.ok) {
    throw new ApiError(res.status, data?.code ?? 'API_ERROR', data?.message ?? 'Erro na comunicação com o servidor.')
  }
  return data as T
}