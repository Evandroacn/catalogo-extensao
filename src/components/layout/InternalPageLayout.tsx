import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import InternalSidebar, { SIDEBAR_WIDTH } from './InternalSidebar'
import DecorativeShapes from './DecorativeShapes'
import { ChangePasswordModal, EditProfileModal } from './AccountModals'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/cn'

export interface InternalPageLayoutProps {
  children: ReactNode
  /** Largura máxima do conteúdo (padrão: 1200px). */
  maxWidth?: number
  className?: string
}

export default function InternalPageLayout({ children, maxWidth = 1200, className }: InternalPageLayoutProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const { logout } = useAuth()
  const [modal, setModal] = useState<'profile' | 'password' | null>(null)

  const handleLogout = async () => {
    await logout()
    toast.info('Sessão encerrada', 'Até logo!')
    navigate('/login')
  }

  return (
    <div className="relative min-h-dvh bg-surface" style={{ ['--sidebar-w' as string]: `${SIDEBAR_WIDTH}px` }}>
      <DecorativeShapes />
      <InternalSidebar onEditProfile={() => setModal('profile')} onChangePassword={() => setModal('password')} onLogout={handleLogout} />

      <main className="relative z-10 pt-14 pb-[88px] md:pt-0 md:pb-0 md:pl-[var(--sidebar-w)]">
        <div className={cn('mx-auto w-full px-5 py-8 sm:px-8 md:px-10 md:py-12', className)} style={{ maxWidth }}>
          {children}
        </div>
      </main>

      <EditProfileModal open={modal === 'profile'} onClose={() => setModal(null)} />
      <ChangePasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
    </div>
  )
}
