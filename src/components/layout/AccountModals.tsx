import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, Mail } from 'lucide-react'
import Modal from '@/components/overlays/Modal'
import AlertBanner from '@/components/ui/AlertBanner'
import AvatarUpload from '@/components/ui/AvatarUpload'
import Button from '@/components/ui/Button'
import PasswordInput from '@/components/ui/PasswordInput'
import TextInput from '@/components/ui/TextInput'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/contexts/AuthContext'
import { authService } from '@/services/authService'
import { ApiError } from '@/services/http'
import { ICON_STROKE } from '@/lib/icons'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits ? `(${digits}` : ''
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export function EditProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, updateUser } = useAuth()
  const toast = useToast()

  // Seção A — Dados cadastrais
  const [name, setName] = useState('')
  const [matricula, setMatricula] = useState('')
  const [phone, setPhone] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; matricula?: string; phone?: string }>({})

  // Seção B — Alteração de e-mail (exige senha atual + confirmação no novo e-mail)
  const [emailSectionOpen, setEmailSectionOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailErrors, setEmailErrors] = useState<{ newEmail?: string; password?: string }>({})
  const [requestingEmail, setRequestingEmail] = useState(false)
  const [pendingEmailSent, setPendingEmailSent] = useState<string | null>(null)

  useEffect(() => {
    if (open && user) {
      setName(user.name)
      setMatricula(user.matricula ?? '')
      setPhone(user.phone ?? '')
      setAvatarUrl(user.avatarUrl)
      setErrors({})
      setEmailSectionOpen(false)
      setNewEmail('')
      setEmailPassword('')
      setEmailErrors({})
      setPendingEmailSent(null)
    }
  }, [open, user])

  const submitProfile = async (event: FormEvent) => {
    event.preventDefault()
    if (!user) return

    const nextErrors: { name?: string; matricula?: string; phone?: string } = {}
    if (name.trim().length < 3) nextErrors.name = 'Informe seu nome completo.'

    const cleanMatricula = matricula.replace(/\D/g, '')
    if (cleanMatricula && !/^\d{6}$/.test(cleanMatricula)) {
      nextErrors.matricula = 'A matrícula deve conter exatamente 6 dígitos numéricos.'
    } else if (user.role !== 'admin' && !cleanMatricula) {
      nextErrors.matricula = 'Informe sua matrícula da UFC (6 dígitos numéricos).'
    }

    const phoneDigits = phone.replace(/\D/g, '')
    if (!phoneDigits) nextErrors.phone = 'Informe seu telefone.'
    else if (phoneDigits.length < 10) nextErrors.phone = 'Informe um telefone válido com DDD.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      const updated = await authService.updateProfile(user.id, {
        name: name.trim(),
        avatarUrl,
        phone: phone.trim(),
        matricula: cleanMatricula || undefined,
      })
      updateUser(updated)
      toast.success('Dados atualizados', 'Suas informações pessoais foram salvas.')
      onClose()
    } catch (err) {
      toast.error('Erro ao salvar perfil', err instanceof Error ? err.message : 'Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const handleRequestEmailChange = async () => {
    if (!user) return
    const next: { newEmail?: string; password?: string } = {}
    const clean = newEmail.trim().toLowerCase()

    if (!clean) next.newEmail = 'Informe o novo endereço de e-mail.'
    else if (!EMAIL_REGEX.test(clean)) next.newEmail = 'Informe um e-mail válido.'
    else if (clean === user.email.toLowerCase()) next.newEmail = 'O novo e-mail deve ser diferente do atual.'

    if (!emailPassword) next.password = 'Informe sua senha atual para confirmar a solicitação.'

    setEmailErrors(next)
    if (Object.keys(next).length) return

    setRequestingEmail(true)
    try {
      await authService.changeEmail(user.id, clean, emailPassword)
      setPendingEmailSent(clean)
      setNewEmail('')
      setEmailPassword('')
      toast.info('Confirmação enviada', `Verifique o link enviado para ${clean}.`)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') {
        setEmailErrors({ password: err.message })
      } else if (err instanceof ApiError && err.code === 'EMAIL_IN_USE') {
        setEmailErrors({ newEmail: err.message })
      } else {
        toast.error('Não foi possível solicitar alteração', err instanceof Error ? err.message : undefined)
      }
    } finally {
      setRequestingEmail(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving || requestingEmail ? () => {} : onClose}
      size="md"
      title="Editar dados pessoais"
      description="Atualize seus dados cadastrais. Você pode cancelar a qualquer momento sem salvar."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving || requestingEmail}>
            Cancelar
          </Button>
          <Button type="submit" form="edit-profile-form" isLoading={saving} disabled={requestingEmail}>
            Salvar alterações
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <form id="edit-profile-form" onSubmit={submitProfile} noValidate className="flex flex-col gap-5">
          <AvatarUpload value={avatarUrl} onChange={(_, url) => setAvatarUrl(url)} className="self-center" />

          <TextInput
            label="Nome completo"
            required
            value={name}
            error={errors.name}
            disabled={saving}
            onChange={(e) => {
              setName(e.target.value)
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
            }}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextInput
              label="Matrícula da UFC"
              required={user?.role !== 'admin'}
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              helperText="Exatamente 6 dígitos numéricos"
              value={matricula}
              error={errors.matricula}
              disabled={saving}
              onChange={(e) => {
                setMatricula(e.target.value.replace(/\D/g, '').slice(0, 6))
                if (errors.matricula) setErrors((prev) => ({ ...prev, matricula: undefined }))
              }}
            />

            <TextInput
              label="Telefone"
              required
              type="tel"
              inputMode="tel"
              maxLength={15}
              placeholder="(85) 99999-9999"
              helperText="Atualização imediata"
              value={phone}
              error={errors.phone}
              disabled={saving}
              onChange={(e) => {
                setPhone(formatPhone(e.target.value))
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }))
              }}
            />
          </div>

          <TextInput label="E-mail atual de acesso" readOnly value={user?.email ?? ''} />
        </form>

        {/* Seção expansível — Alteração de e-mail (RF-USU-27 e RF-USU-28) */}
        <div className="rounded-[12px] border border-neutral-200 bg-neutral-100/70">
          <button
            type="button"
            onClick={() => setEmailSectionOpen((prev) => !prev)}
            aria-expanded={emailSectionOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left body-small font-semibold text-primary-600 outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
          >
            <span className="inline-flex items-center gap-2">
              <Mail strokeWidth={ICON_STROKE} className="size-4" aria-hidden />
              Solicitar alteração de e-mail
            </span>
            {emailSectionOpen ? (
              <ChevronUp strokeWidth={ICON_STROKE} className="size-4" aria-hidden />
            ) : (
              <ChevronDown strokeWidth={ICON_STROKE} className="size-4" aria-hidden />
            )}
          </button>

          {emailSectionOpen && (
            <div className="flex flex-col gap-4 border-t border-neutral-200 p-4">
              {pendingEmailSent && (
                <AlertBanner kind="info" title="Confirmação enviada para o novo e-mail">
                  Enviamos um link de confirmação para <strong>{pendingEmailSent}</strong>. O identificador usado no
                  login só será atualizado após você confirmar o novo endereço.
                </AlertBanner>
              )}

              <TextInput
                label="Novo e-mail"
                type="email"
                placeholder="novo.email@ufc.br"
                value={newEmail}
                error={emailErrors.newEmail}
                disabled={requestingEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value)
                  if (emailErrors.newEmail) setEmailErrors((prev) => ({ ...prev, newEmail: undefined }))
                }}
              />

              <PasswordInput
                label="Senha atual"
                required
                placeholder="Confirme sua senha atual"
                value={emailPassword}
                error={emailErrors.password}
                disabled={requestingEmail}
                onChange={(e) => {
                  setEmailPassword(e.target.value)
                  if (emailErrors.password) setEmailErrors((prev) => ({ ...prev, password: undefined }))
                }}
              />

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={requestingEmail}
                  onClick={handleRequestEmailChange}
                >
                  Solicitar alteração de e-mail
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const [values, setValues] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setValues({ current: '', next: '', confirm: '' })
      setErrors({})
    }
  }, [open])

  const set = (key: keyof typeof values) => (e: ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!user) return
    const nextErrors: typeof errors = {}
    if (!values.current) nextErrors.current = 'Informe sua senha atual.'
    if (values.next.length < 8) nextErrors.next = 'A nova senha deve ter no mínimo 8 caracteres.'
    if (values.confirm !== values.next) nextErrors.confirm = 'As senhas não coincidem.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      await authService.changePassword(user.id, values.current, values.next)
      toast.success('Senha alterada com sucesso!', 'Use a nova senha no próximo acesso.')
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') setErrors({ current: err.message })
      else toast.error('Não foi possível alterar a senha', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving ? () => {} : onClose}
      size="sm"
      title="Alterar senha"
      description="Por segurança, confirme sua senha atual antes de definir uma nova."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="change-password-form" isLoading={saving}>
            Atualizar senha
          </Button>
        </>
      }
    >
      <form id="change-password-form" onSubmit={submit} noValidate className="flex flex-col gap-5">
        <PasswordInput
          label="Senha atual"
          required
          value={values.current}
          onChange={set('current')}
          error={errors.current}
        />
        <PasswordInput
          label="Nova senha"
          required
          autoComplete="new-password"
          value={values.next}
          onChange={set('next')}
          error={errors.next}
          helperText="Mínimo de 8 caracteres"
        />
        <PasswordInput
          label="Confirmar nova senha"
          required
          autoComplete="new-password"
          value={values.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
      </form>
    </Modal>
  )
}
