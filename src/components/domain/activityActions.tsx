import {
  Archive,
  ClipboardCheck,
  Clock,
  Eye,
  EyeOff,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import type { Activity, SessionRole } from '@/types'

export type ActivityActionId =
  | 'view'
  | 'edit'
  | 'submit'
  | 'review'
  | 'history'
  | 'archive'
  | 'unpublish'
  | 'reactivate'
  | 'delete'

export interface ActivityAction {
  id: ActivityActionId
  label: string
  icon: LucideIcon
  destructive?: boolean
}

const ACTIONS: Record<ActivityActionId, ActivityAction> = {
  view: { id: 'view', label: 'Visualizar', icon: Eye },
  edit: { id: 'edit', label: 'Editar', icon: Pencil },
  submit: { id: 'submit', label: 'Enviar para revisão', icon: Send },
  review: { id: 'review', label: 'Revisar', icon: ClipboardCheck },
  history: { id: 'history', label: 'Ver histórico', icon: Clock },
  archive: { id: 'archive', label: 'Arquivar', icon: Archive },
  unpublish: { id: 'unpublish', label: 'Despublicar', icon: EyeOff },
  reactivate: { id: 'reactivate', label: 'Reativar', icon: RotateCcw },
  delete: { id: 'delete', label: 'Excluir definitivamente', icon: Trash2, destructive: true },
}

/**
 * Regras de negócio do menu ⋮ por status e permissão.
 * - Rascunho: Arquivar só para Admin.
 * - Publicada: Despublicar e Arquivar só para Admin.
 * - Arquivada: Reativar e Excluir definitivamente só para Admin.
 */
export function getActivityActions(activity: Pick<Activity, 'status'>, role: SessionRole): ActivityAction[] {
  const isAdmin = role === 'admin'
  const ids: ActivityActionId[] = (() => {
    switch (activity.status) {
      case 'rascunho':
        return ['edit', 'submit', 'history', ...(isAdmin ? (['archive'] as const) : [])]
      case 'em_revisao':
        return [isAdmin ? 'review' : 'view', 'history']
      case 'devolvida':
        return ['edit', 'submit', 'history']
      case 'publicada':
        return ['view', 'edit', 'history', ...(isAdmin ? (['unpublish', 'archive'] as const) : [])]
      case 'arquivada':
        return ['view', 'history', ...(isAdmin ? (['reactivate', 'delete'] as const) : [])]
    }
  })()
  return ids.map((id) => ACTIONS[id])
}
