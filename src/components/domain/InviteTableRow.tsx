import type { ReactNode } from 'react'
import { Check, RotateCcw, XCircle } from 'lucide-react'
import IconButton from '@/components/ui/IconButton'
import StatusDot, { type StatusTone } from '@/components/ui/StatusDot'
import type { Invite } from '@/types'
import { cn } from '@/lib/cn'
import { formatDayMonthTime, formatDaysAgo } from '@/lib/format'
import { ICON_STROKE } from '@/lib/icons'

type VisibleStatus = Exclude<Invite['status'], 'cancelado'>

const STATUS_META: Record<VisibleStatus, { label: string; tone: StatusTone }> = {
  aceito: { label: 'Aceito', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  expirado: { label: 'Expirado', tone: 'muted' },
}

export const INVITE_COLUMNS = ['Tipo', 'Nome Completo', 'E-mail cadastrado', 'Data de envio', 'Período', 'Status', 'Ação'] as const

/** Grade compartilhada entre cabeçalho e linhas (desktop). */
export const INVITE_GRID = 'md:grid md:grid-cols-[64px_minmax(140px,1.3fr)_minmax(180px,1.5fr)_minmax(120px,1fr)_minmax(90px,0.8fr)_minmax(90px,0.8fr)_96px]'

export interface InviteTableRowProps {
  invite: Invite
  onResend?: (invite: Invite) => void
  onCancel?: (invite: Invite) => void
  /** IDs de ações em andamento (exibe loading nos botões). */
  busy?: boolean
}

function Cell({ label, children, className, valueClassName = 'body-small font-medium' }: { label: string; children: ReactNode; className?: string; valueClassName?: string }) {
  return (
    <div role="cell" className={cn('flex items-center gap-2 md:justify-center md:border-l md:border-divider md:px-3 md:first:border-l-0', className)}>
      <span className="w-28 shrink-0 text-caption text-neutral-600 md:sr-only">{label}</span>
      <span className={cn('min-w-0 truncate text-ink md:text-center', valueClassName)}>
        {children}
      </span>
    </div>
  )
}

export default function InviteTableRow({ invite, onResend, onCancel, busy }: InviteTableRowProps) {
  const status = (invite.status === 'cancelado' ? 'expirado' : invite.status) as VisibleStatus
  const meta = STATUS_META[status]
  const name = invite.name ?? invite.email.split('@')[0]

  const actions = (
    <div className="flex items-center justify-center gap-1">
      {status === 'aceito' && <Check strokeWidth={2} className="size-5 text-success-500" aria-label="Convite aceito" role="img" />}
      {status !== 'aceito' && (
        <IconButton
          variant="ghost"
          size="sm"
          label="Reenviar convite"
          icon={<RotateCcw strokeWidth={ICON_STROKE} />}
          disabled={busy}
          onClick={() => onResend?.(invite)}
        />
      )}
      {status === 'pendente' && (
        <IconButton
          variant="ghost"
          size="sm"
          label="Cancelar convite"
          icon={<XCircle strokeWidth={ICON_STROKE} />}
          disabled={busy}
          onClick={() => onCancel?.(invite)}
          intent="danger"
        />
      )}
    </div>
  )

  return (
    <div
      role="row"
      className={cn(
        // Mobile: card empilhado
        'flex flex-col gap-2 rounded-[12px] border border-neutral-200 bg-white p-4',
        // Desktop: linha da tabela
        'md:min-h-[60px] md:items-stretch md:gap-0 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:transition-colors md:hover:bg-primary-100/60',
        INVITE_GRID,
        busy && 'opacity-60',
      )}
    >
      {/* Cabeçalho do card mobile */}
      <div className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-3 md:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <StatusDot tone={meta.tone} size="lg" label={meta.label} />
          <div className="min-w-0">
            <p className="truncate body-large text-primary-600">{name}</p>
            <p className="text-caption text-neutral-600">{meta.label}</p>
          </div>
        </div>
        {actions}
      </div>

      <div role="cell" className="hidden items-center justify-center md:flex">
        <StatusDot tone={meta.tone} size="lg" label={meta.label} />
      </div>
      <Cell label="Nome Completo" className="hidden md:flex">
        {name}
      </Cell>
      <Cell label="E-mail cadastrado">{invite.email}</Cell>
      <Cell label="Data de envio" valueClassName="text-caption font-medium">
        {formatDayMonthTime(invite.sentAt)}
      </Cell>
      <Cell label="Período" valueClassName="text-caption font-medium">
        {formatDaysAgo(invite.sentAt)}
      </Cell>
      <Cell label="Status" className="hidden md:flex">
        {meta.label}
      </Cell>
      <div role="cell" className="hidden items-center justify-center md:flex md:border-l md:border-divider">
        {actions}
      </div>
    </div>
  )
}

/** Contêiner da tabela: cabeçalho no desktop, lista de cards no mobile. */
export function InviteTable({ children, label = 'Convites enviados', className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div role="table" aria-label={label} className={cn('md:overflow-hidden md:rounded-[10px] md:border-[1.5px] md:border-primary-600 md:bg-neutral-100 md:px-3 md:py-3', className)}>
      <div role="rowgroup" className="hidden md:block">
        <div role="row" className={cn(INVITE_GRID, 'min-h-[44px]')}>
          {INVITE_COLUMNS.map((column) => (
            <div
              key={column}
              role="columnheader"
              className="flex items-center justify-center border-l border-divider px-3 text-center text-caption font-semibold text-primary-600 first:border-l-0"
            >
              {column}
            </div>
          ))}
        </div>
      </div>
      <div role="rowgroup" className="flex flex-col gap-3 md:gap-0">
        {children}
      </div>
    </div>
  )
}
