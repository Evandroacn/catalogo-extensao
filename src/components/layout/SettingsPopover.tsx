import type { ReactNode } from 'react'
import { Lock, LogOut, Pencil } from 'lucide-react'
import DropdownMenu, { type DropdownPlacement, type DropdownTriggerProps } from '@/components/overlays/DropdownMenu'
import Avatar from '@/components/ui/Avatar'
import Badge from '@/components/ui/Badge'
import { useAuth } from '@/contexts/AuthContext'
import { ICON_STROKE } from '@/lib/icons'

export interface SettingsActions {
  onEditProfile: () => void
  onChangePassword: () => void
  onLogout: () => void
}

export interface SettingsPopoverProps extends SettingsActions {
  trigger: (props: DropdownTriggerProps & { open: boolean }) => ReactNode
  placement?: DropdownPlacement
}

/** Menu de configurações da conta (Editar dados · Alterar senha · Sair). */
export default function SettingsPopover({ trigger, placement = 'right-end', onEditProfile, onChangePassword, onLogout }: SettingsPopoverProps) {
  const { user } = useAuth()
  const roleVariant = user?.role === 'admin' ? 'orientadora' : user?.role === 'ex-bolsista' ? 'ex-bolsista' : 'bolsista'

  return (
    <DropdownMenu
      label="Configurações"
      placement={placement}
      minWidth={256}
      trigger={trigger}
      header={
        user && (
          <div className="flex items-center gap-3">
            <Avatar name={user.name} src={user.avatarUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate text-button-sm text-primary-800">{user.name}</p>
              <Badge variant={roleVariant} size="sm" className="mt-1" />
            </div>
          </div>
        )
      }
      items={[
        { id: 'edit', label: 'Editar dados pessoais', icon: <Pencil strokeWidth={ICON_STROKE} />, onSelect: onEditProfile },
        { id: 'password', label: 'Alterar senha', icon: <Lock strokeWidth={ICON_STROKE} />, onSelect: onChangePassword },
        { type: 'separator', id: 'sep' },
        { id: 'logout', label: 'Sair', icon: <LogOut strokeWidth={ICON_STROKE} />, variant: 'destructive', onSelect: onLogout },
      ]}
    />
  )
}
