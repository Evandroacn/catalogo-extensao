import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, SearchX, User, UserX } from 'lucide-react'
import InternalPageLayout from '@/components/layout/InternalPageLayout'
import StatusTabBar, { type StatusTab } from '@/components/layout/StatusTabBar'
import MemberCard from '@/components/domain/MemberCard'
import NotificationsBell from '@/components/domain/NotificationsBell'
import ConfirmModal from '@/components/overlays/ConfirmModal'
import Modal from '@/components/overlays/Modal'
import AlertBanner from '@/components/ui/AlertBanner'
import Button from '@/components/ui/Button'
import SearchBar from '@/components/ui/SearchBar'
import TextInput from '@/components/ui/TextInput'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/contexts/AuthContext'
import { membersService } from '@/services/membersService'
import type { User as MemberUser } from '@/types'
import { ICON_STROKE } from '@/lib/icons'

type MembersTab = 'ativos' | 'ex-membros'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function MemberSkeleton() {
  return (
    <div aria-hidden className="flex h-[320px] flex-col gap-5 rounded-[10px] border-[1.5px] border-primary-200 bg-neutral-100 p-[17px]">
      <div className="h-[174px] animate-pulse rounded-[10px] bg-primary-200" />
      <div className="mx-auto h-5 w-40 animate-pulse rounded bg-primary-100" />
      <div className="mx-auto h-4 w-48 animate-pulse rounded bg-primary-100" />
    </div>
  )
}

export default function MembersPage() {
  const { isAdmin } = useAuth()
  const toast = useToast()

  const [activeTab, setActiveTab] = useState<MembersTab>('ativos')
  const [search, setSearch] = useState('')
  const [members, setMembers] = useState<MemberUser[] | null>(null)
  const [membersError, setMembersError] = useState(false)

  // Modal de cadastro direto na tabela Usuario (2 SELECTs + 1 INSERT)
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [matricula, setMatricula] = useState('')
  const [phone, setPhone] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; matricula?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [memberToToggle, setMemberToToggle] = useState<{ member: MemberUser; kind: 'deactivate' | 'reactivate' } | null>(null)

  const loadMembers = useCallback(() => {
    setMembersError(false)
    setMembers(null)
    membersService
      .listMembers({
        search: search.trim() || undefined,
        active: activeTab === 'ativos',
      })
      .then((list) => {
        const sorted = [...list].sort((a, b) => (a.role === 'admin' ? -1 : b.role === 'admin' ? 1 : a.name.localeCompare(b.name)))
        setMembers(sorted)
      })
      .catch(() => setMembersError(true))
  }, [activeTab, search])

  useEffect(() => {
    const timer = window.setTimeout(loadMembers, search ? 180 : 0)
    return () => window.clearTimeout(timer)
  }, [loadMembers, search])

  const tabs = useMemo<StatusTab[]>(
    () => [
      { id: 'ativos', label: 'Membros ativos', icon: User },
      { id: 'ex-membros', label: 'Ex-membros', icon: UserX },
    ],
    [],
  )

  const openModal = () => {
    setName('')
    setEmail('')
    setMatricula('')
    setPhone('')
    setFieldErrors({})
    setSubmitError(null)
    setModalOpen(true)
  }

  const handleCreateMember = async (event: FormEvent) => {
    event.preventDefault()
    const errs: { name?: string; email?: string; matricula?: string } = {}
    if (!name.trim()) errs.name = 'Informe o nome completo.'
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) errs.email = 'Informe um e-mail válido.'
    const cleanMat = matricula.replace(/\D/g, '')
    if (cleanMat.length !== 6) errs.matricula = 'A matrícula deve ter 6 dígitos numéricos.'

    setFieldErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitError(null)
    setSaving(true)
    try {
      const created = await membersService.createMember({
        name: name.trim(),
        email: email.trim(),
        matricula: cleanMat,
        phone: phone.trim() || undefined,
      })
      setModalOpen(false)
      toast.success('Membro cadastrado no banco!', `${created.name} já pode acessar com a senha padrão ufc2025.`)
      setActiveTab('ativos')
      loadMembers()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Não foi possível cadastrar o membro.')
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmToggleMember = async () => {
    if (!memberToToggle) return
    try {
      const updated = await membersService.toggleMemberStatus(memberToToggle.member.id)
      toast.success(
        memberToToggle.kind === 'deactivate' ? 'Membro desativado' : 'Membro reativado',
        `${updated.name} foi atualizado(a) no banco de dados.`,
      )
      loadMembers()
    } catch (err) {
      toast.error('Erro ao atualizar membro', err instanceof Error ? err.message : 'Tente novamente.')
      throw err
    }
  }

  return (
    <InternalPageLayout>
      <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 pb-12">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h1 className="title-h2 text-neutral-900">Membros do Projeto</h1>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Pesquise por..."
              label="Pesquisar membros"
              className="sm:w-[250px] lg:w-[280px]"
            />

            <div className="flex items-center gap-3">
              {isAdmin && (
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<Plus strokeWidth={ICON_STROKE} />}
                  onClick={openModal}
                  className="flex-1 sm:flex-none"
                >
                  Novo Membro
                </Button>
              )}
              <NotificationsBell />
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[460px]">
          <StatusTabBar tabs={tabs} value={activeTab} onChange={(id) => setActiveTab(id as MembersTab)} label="Seções de membros" />
        </div>

        {membersError ? (
          <AlertBanner
            kind="error"
            title="Não foi possível carregar os membros"
            action={
              <Button size="sm" variant="outline" onClick={loadMembers}>
                Tentar novamente
              </Button>
            }
          >
            Verifique se o servidor backend (porta 3001) está rodando.
          </AlertBanner>
        ) : members === null ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, index) => (
              <MemberSkeleton key={`mem-skel-${index}`} />
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-[16px] border border-neutral-200 bg-white px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-primary-100 text-primary-600">
              <SearchX strokeWidth={ICON_STROKE} className="size-7" aria-hidden />
            </span>
            <h2 className="title-h4 text-primary-800">Nenhum membro encontrado</h2>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Lista de membros">
            {members.map((member) => (
              <li key={member.id}>
                <MemberCard
                  member={member}
                  canManage={isAdmin}
                  onDeactivate={(m) => setMemberToToggle({ member: m, kind: 'deactivate' })}
                  onReactivate={(m) => setMemberToToggle({ member: m, kind: 'reactivate' })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        size="md"
        title="Cadastrar novo membro"
        description="Valida e-mail e matrícula no banco antes de inserir o novo usuário."
        footer={
          <>
            <Button variant="ghost" disabled={saving} onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="create-member-form" variant="primary" isLoading={saving}>
              Cadastrar
            </Button>
          </>
        }
      >
        <form id="create-member-form" onSubmit={handleCreateMember} noValidate className="flex flex-col gap-5">
          {submitError && (
            <AlertBanner kind="error" title="Não foi possível cadastrar" onDismiss={() => setSubmitError(null)}>
              {submitError}
            </AlertBanner>
          )}
          <TextInput label="Nome completo" required value={name} error={fieldErrors.name} onChange={(e) => setName(e.target.value)} />
          <TextInput label="E-mail institucional" type="email" required value={email} error={fieldErrors.email} onChange={(e) => setEmail(e.target.value)} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextInput
              label="Matrícula (6 dígitos)"
              required
              inputMode="numeric"
              maxLength={6}
              value={matricula}
              error={fieldErrors.matricula}
              onChange={(e) => setMatricula(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <TextInput label="Telefone" placeholder="(85) 99999-9999" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(memberToToggle)}
        onClose={() => setMemberToToggle(null)}
        onConfirm={handleConfirmToggleMember}
        kind={memberToToggle?.kind ?? 'deactivate'}
        subject={memberToToggle?.member.name ?? ''}
      />
    </InternalPageLayout>
  )
}