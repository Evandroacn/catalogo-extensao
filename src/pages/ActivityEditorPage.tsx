import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Clock, Eye, Lock, Save, Send } from 'lucide-react'
import InternalPageLayout from '@/components/layout/InternalPageLayout'
import StepTabs, { ACTIVITY_STEPS } from '@/components/layout/StepTabs'
import ActivityDetailContent from '@/components/domain/ActivityDetailContent'
import { CoverUpload, FileUploadDropzone, type UploadedFile } from '@/components/domain/FileUpload'
import { MarkdownEditor } from '@/components/domain/Markdown'
import MaterialListInput from '@/components/domain/MaterialListInput'
import { HistoryTimelineItem, ReviewCommentBox, historyEntryToItem } from '@/components/domain/ReviewAndHistory'
import ConfirmModal from '@/components/overlays/ConfirmModal'
import Modal from '@/components/overlays/Modal'
import AlertBanner from '@/components/ui/AlertBanner'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import IconButton from '@/components/ui/IconButton'
import MultiSelectInput from '@/components/ui/MultiSelectInput'
import SelectInput, { type SelectOption } from '@/components/ui/SelectInput'
import Textarea from '@/components/ui/Textarea'
import TextInput from '@/components/ui/TextInput'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/contexts/AuthContext'
import { activitiesService } from '@/services/activitiesService'
import { ApiError } from '@/services/http'
import type { Activity, ActivityHistoryEntry, ActivityInput, ActivityType, SchoolLevel } from '@/types'
import { cn } from '@/lib/cn'
import { ICON_STROKE } from '@/lib/icons'

type EditorStep = 'info' | 'plano' | 'arquivos'

const MODALITY_OPTIONS: SelectOption[] = [
  { value: 'Desplugada', label: 'Desplugada (sem computador)' },
  { value: 'Plugada', label: 'Plugada (com computador/dispositivos)' },
]

const DURATION_OPTIONS: SelectOption[] = [
  { value: '50', label: '1 aula (50 min)' },
  { value: '100', label: '2 aulas (100 min)' },
  { value: '150', label: '3 aulas (150 min)' },
  { value: '200', label: '4+ aulas (200+ min)' },
]

const SEQUENCE_OPTIONS: SelectOption[] = [
  { value: 'Aula única', label: 'Aula única' },
  { value: '2 encontros', label: 'Sequência de 2 encontros' },
  { value: '3 encontros', label: 'Sequência de 3 encontros' },
  { value: '4+ encontros', label: 'Sequência de 4+ encontros' },
]

const SCHOOL_LEVEL_OPTIONS: SelectOption[] = [
  { value: 'Educação Infantil', label: 'Educação Infantil' },
  { value: 'Anos Iniciais', label: 'Fundamental — Anos Iniciais' },
  { value: 'Anos Finais', label: 'Fundamental — Anos Finais' },
  { value: 'Ensino Médio', label: 'Ensino Médio' },
]

const SUBJECT_OPTIONS: SelectOption[] = [
  { value: 'Matemática', label: 'Matemática' },
  { value: 'Português', label: 'Português' },
  { value: 'Ciências', label: 'Ciências' },
  { value: 'História', label: 'História' },
  { value: 'Geografia', label: 'Geografia' },
  { value: 'Artes', label: 'Artes' },
  { value: 'Computação', label: 'Computação' },
  { value: 'Interdisciplinar', label: 'Interdisciplinar' },
]

const PILLARS = ['Decomposição', 'Abstração', 'Reconhecimento', 'Algoritmos'] as const

const BNCC_OPTIONS: SelectOption[] = [
  { value: '[EF01MA01] Utilizar números naturais como indicador de quantidade ou de ordem', label: '[EF01MA01] Números naturais como indicador de quantidade ou ordem' },
  { value: '[EF03MA10] Identificar regularidades em sequências ordenadas de números naturais', label: '[EF03MA10] Regularidades em sequências ordenadas' },
  { value: '[EF05CO01] Reconhecer objetos do mundo real e/ou digital que podem ser representados através de listas', label: '[EF05CO01] Representação através de listas' },
  { value: '[EF06CO02] Elaborar algoritmos que envolvam instruções sequenciais, de repetição e de seleção', label: '[EF06CO02] Algoritmos sequenciais, repetição e seleção' },
  { value: '[EF07CO03] Construir soluções computacionais de problemas de diferentes áreas do conhecimento', label: '[EF07CO03] Soluções computacionais interdisciplinares' },
  { value: '[EF08CO01] Construir soluções de problemas usando a técnica de recursão', label: '[EF08CO01] Resolução de problemas com recursão' },
  { value: '[EF09CO02] Construir soluções usando decomposição e abstração', label: '[EF09CO02] Decomposição e abstração em problemas' },
  { value: '[EM13CO01] Explorar e construir a solução de problemas por meio da reutilização de partes de soluções existentes', label: '[EM13CO01] Reutilização e modularização de soluções' },
]

const RELATED_CONTENTS_OPTIONS: SelectOption[] = [
  { value: 'Números Binários', label: 'Números Binários' },
  { value: 'Equação de 2º grau', label: 'Equação de 2º grau' },
  { value: 'Sequências e Padrões', label: 'Sequências e Padrões' },
  { value: 'Lógica Proposicional', label: 'Lógica Proposicional' },
  { value: 'Frações', label: 'Frações' },
  { value: 'Matrizes', label: 'Matrizes' },
  { value: 'Estruturas Condicionais', label: 'Estruturas Condicionais' },
  { value: 'Laços de Repetição', label: 'Laços de Repetição' },
  { value: 'Interpretação de Texto', label: 'Interpretação de Texto' },
  { value: 'Programação em Blocos', label: 'Programação em Blocos' },
]

interface FormErrors {
  title?: string
  summary?: string
  type?: string
  durationMinutes?: string
  sequence?: string
  schoolLevel?: string
  subject?: string
  pillars?: string
  description?: string
}

export default function ActivityEditorPage() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [step, setStep] = useState<EditorStep>('info')
  const [loading, setLoading] = useState(isEditing)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lockMessage, setLockMessage] = useState<string | null>(null)
  const [existing, setExisting] = useState<Activity | null>(null)

  // Campos do formulário
  const [coverUrl, setCoverUrl] = useState<string | undefined>()
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [type, setType] = useState<ActivityType | ''>('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [sequence, setSequence] = useState('')
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel | ''>('')
  const [subject, setSubject] = useState('')
  const [pillars, setPillars] = useState<string[]>([])
  const [bnccCodes, setBnccCodes] = useState<string[]>([])
  const [relatedContents, setRelatedContents] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [materials, setMaterials] = useState<string[]>([])

  // Controle de estado
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [validationSummary, setValidationSummary] = useState<string[]>([])
  const [savingDraft, setSavingDraft] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Modais
  const [previewOpen, setPreviewOpen] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyItems, setHistoryItems] = useState<ActivityHistoryEntry[] | null>(null)

  const lockAcquiredRef = useRef(false)
  const isLocked = Boolean(lockMessage)

  // Carrega dados + adquire lock de edição simultânea (S009)
  useEffect(() => {
    if (!isEditing || !id || !user) return
    let active = true
    const actor = { id: user.id, name: user.name }

    setLoading(true)
    setLoadError(null)
    setLockMessage(null)

    activitiesService
      .getById(id)
      .then(async (data) => {
        if (!active) return
        if (!['rascunho', 'devolvida'].includes(data.status)) {
          toast.info('Esta atividade não está aberta para edição.')
          navigate(`/atividade/${data.id}`, { replace: true })
          return
        }

        setExisting(data)
        setCoverUrl(data.coverUrl)
        setTitle(data.title)
        setSummary(data.summary)
        setType(data.type)
        setDurationMinutes(String(data.durationMinutes || 50))
        setSequence(data.sequence ?? 'Aula única')
        setSchoolLevel(data.schoolLevels[0] ?? '')
        setSubject(data.subjects[0] ?? '')
        setPillars(data.pillars?.length ? data.pillars : ['Algoritmos'])
        setBnccCodes(data.bnccCodes)
        setRelatedContents(data.relatedContents)
        setDescription(data.description)
        setMaterials(data.materials)
        setFiles(
          data.attachments.map((att) => ({
            id: att.id,
            name: att.name,
            sizeBytes: att.sizeBytes,
            url: att.url,
          })),
        )
        setDirty(false)

        try {
          await activitiesService.acquireEditLock(id, actor)
          if (active) lockAcquiredRef.current = true
        } catch (err) {
          if (active && err instanceof ApiError && err.code === 'ACTIVITY_LOCKED') {
            setLockMessage(`${err.message} A edição está temporariamente bloqueada até que seja liberada.`)
          }
        }
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar a atividade.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (lockAcquiredRef.current && id && user) {
        lockAcquiredRef.current = false
        activitiesService.releaseEditLock(id, { id: user.id, name: user.name }).catch(() => {})
      }
    }
  }, [id, isEditing, user, navigate, toast])

  const markDirty = () => {
    if (!dirty) setDirty(true)
  }

  const clearFieldError = (field: keyof FormErrors) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const togglePillar = (pillar: string) => {
    if (isLocked) return
    markDirty()
    clearFieldError('pillars')
    setPillars((prev) => (prev.includes(pillar) ? prev.filter((p) => p !== pillar) : [...prev, pillar]))
  }

  const buildPayload = (): ActivityInput => ({
    title: title.trim() || 'Rascunho sem título',
    summary: summary.trim(),
    description,
    type: (type || 'Desplugada') as ActivityType,
    durationMinutes: Number(durationMinutes) || 50,
    sequence: sequence || undefined,
    schoolLevels: schoolLevel ? [schoolLevel] : [],
    subjects: subject ? [subject] : [],
    pillars,
    bnccCodes,
    relatedContents,
    coverUrl,
    materials,
  })

  const syncNewAttachments = async (activityId: string, actor: { id: string; name: string }) => {
    const newFiles = files.filter((f) => Boolean(f.file))
    for (const item of newFiles) {
      if (item.file) {
        await activitiesService.uploadAttachment(activityId, item.file, actor)
      }
    }
  }

  /** Salvar rascunho: permitido a qualquer momento, mesmo com campos em branco (S008). */
  const handleSaveDraft = async () => {
    if (!user || isLocked) return
    const actor = { id: user.id, name: user.name }
    setSavingDraft(true)
    try {
      const payload = buildPayload()
      let saved: Activity
      if (existing) {
        saved = await activitiesService.updateActivity(existing.id, payload, actor)
      } else {
        saved = await activitiesService.createDraft(payload, actor)
      }
      await syncNewAttachments(saved.id, actor)
      setExisting(saved)
      setDirty(false)
      toast.success('Rascunho salvo!', 'Você pode continuar editando quando quiser.')
      if (!isEditing) {
        navigate(`/painel/atividade/${saved.id}/editar`, { replace: true })
      }
    } catch (err) {
      toast.error('Erro ao salvar rascunho', err instanceof Error ? err.message : 'Tente novamente.')
    } finally {
      setSavingDraft(false)
    }
  }

  /** Validação completa de integridade antes de submeter para revisão (S011). */
  const validateForSubmit = (): { valid: boolean; firstErrorStep: EditorStep } => {
    const next: FormErrors = {}
    const missing: string[] = []

    if (!title.trim()) {
      next.title = 'Informe o título da atividade.'
      missing.push('Título da Atividade')
    }
    if (!summary.trim()) {
      next.summary = 'Escreva um resumo pedagógico breve.'
      missing.push('Resumo Pedagógico')
    }
    if (!type) {
      next.type = 'Selecione a modalidade.'
      missing.push('Modalidade da Atividade')
    }
    if (!durationMinutes) {
      next.durationMinutes = 'Selecione o tempo por aula.'
      missing.push('Tempo por aula')
    }
    if (!sequence) {
      next.sequence = 'Selecione a sequência didática.'
      missing.push('Sequência Didática')
    }
    if (!schoolLevel) {
      next.schoolLevel = 'Selecione o nível escolar.'
      missing.push('Nível Escolar Sugerido')
    }
    if (!subject) {
      next.subject = 'Selecione a matéria principal.'
      missing.push('Matéria Principal')
    }
    if (pillars.length === 0) {
      next.pillars = 'Selecione pelo menos um pilar do Pensamento Computacional.'
      missing.push('Pilares do Pensamento Computacional')
    }
    if (!description.trim()) {
      next.description = 'Preencha o plano de aula em Markdown antes de submeter.'
      missing.push('Plano de Aula')
    }

    setErrors(next)
    setValidationSummary(missing)

    const hasInfoError = Boolean(
      next.title ||
        next.summary ||
        next.type ||
        next.durationMinutes ||
        next.sequence ||
        next.schoolLevel ||
        next.subject ||
        next.pillars,
    )
    const firstErrorStep: EditorStep = hasInfoError ? 'info' : 'plano'
    return { valid: missing.length === 0, firstErrorStep }
  }

  const handleSubmitForReview = async () => {
    if (!user || isLocked) return
    const { valid, firstErrorStep } = validateForSubmit()
    if (!valid) {
      setStep(firstErrorStep)
      toast.warning('Campos obrigatórios pendentes', 'Preencha os itens destacados antes de enviar para revisão.')
      return
    }

    const actor = { id: user.id, name: user.name }
    setSubmitting(true)
    try {
      const payload = buildPayload()
      let saved: Activity
      if (existing) {
        saved = await activitiesService.updateActivity(existing.id, payload, actor)
      } else {
        saved = await activitiesService.createDraft(payload, actor)
      }
      await syncNewAttachments(saved.id, actor)
      await activitiesService.submitForReview(saved.id, actor)
      setDirty(false)
      toast.success('Atividade enviada para revisão!', 'A coordenação foi notificada para avaliar o material.')
      navigate('/painel', { replace: true })
    } catch (err) {
      toast.error('Não foi possível submeter', err instanceof Error ? err.message : 'Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelClick = () => {
    if (dirty) setCancelConfirmOpen(true)
    else navigate('/painel')
  }

  const openHistory = useCallback(() => {
    if (!existing) return
    setHistoryOpen(true)
    setHistoryItems(null)
    activitiesService
      .getHistory(existing.id)
      .then((entries) => setHistoryItems([...entries].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())))
      .catch(() => setHistoryItems([]))
  }, [existing])

  const stepsWithCompletion = useMemo(
    () =>
      ACTIVITY_STEPS.map((s) => ({
        ...s,
        completed:
          s.id === 'info'
            ? Boolean(title.trim() && summary.trim() && type && durationMinutes && sequence && schoolLevel && subject && pillars.length)
            : s.id === 'plano'
              ? Boolean(description.trim())
              : files.length > 0 || materials.length > 0,
      })),
    [title, summary, type, durationMinutes, sequence, schoolLevel, subject, pillars, description, files, materials],
  )

  /** Objeto montado em tempo real para o Modal de Pré-visualização (S018). */
  const previewActivity = useMemo<Partial<Activity>>(
    () => ({
      title: title.trim(),
      summary: summary.trim(),
      description,
      type: (type || undefined) as ActivityType | undefined,
      durationMinutes: Number(durationMinutes) || undefined,
      schoolLevels: schoolLevel ? [schoolLevel] : [],
      subjects: subject ? [subject] : [],
      bnccCodes,
      relatedContents: Array.from(new Set([...pillars, ...relatedContents])),
      coverUrl,
      materials,
      status: existing?.status ?? 'rascunho',
      authorName: existing?.authorName ?? user?.name,
      attachments: files.map((f) => ({
        id: f.id,
        name: f.name,
        sizeBytes: f.sizeBytes,
        mimeType: f.file?.type ?? 'application/octet-stream',
        url: f.url ?? '',
        uploadedAt: new Date().toISOString(),
      })),
    }),
    [title, summary, description, type, durationMinutes, schoolLevel, subject, bnccCodes, pillars, relatedContents, coverUrl, materials, existing, user, files],
  )

  const reviewReviewer = existing?.reviewedByName ?? 'Profa. Mara Franklin Bonates'
  const reviewDate = existing?.reviewedAt ?? existing?.updatedAt ?? new Date().toISOString()
  const fieldComments = existing?.status === 'devolvida' ? existing.fieldComments : undefined

  return (
    <InternalPageLayout>
      <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 pb-12">
        {/* Cabeçalho */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <IconButton
              label="Voltar ao painel"
              icon={<ArrowLeft strokeWidth={ICON_STROKE} />}
              size="lg"
              onClick={handleCancelClick}
            />
            <h1 className="title-h2 text-neutral-900">{isEditing ? 'Editar Atividade' : 'Nova Atividade'}</h1>
            {existing && <Badge variant={existing.status} />}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              size="lg"
              leftIcon={<Eye strokeWidth={ICON_STROKE} />}
              onClick={() => setPreviewOpen(true)}
            >
              Visualizar Preview
            </Button>
            {existing && (
              <IconButton
                label="Histórico de alterações"
                icon={<Clock strokeWidth={ICON_STROKE} />}
                size="lg"
                onClick={openHistory}
              />
            )}
          </div>
        </header>

        {/* Abas de etapa */}
        <div className="max-w-[600px]">
          <StepTabs
            steps={stepsWithCompletion}
            value={step}
            onChange={(next) => setStep(next as EditorStep)}
            label="Etapas de documentação da atividade"
          />
        </div>

        {/* Alertas globais */}
        {lockMessage && (
          <AlertBanner kind="warning" title="Edição bloqueada temporariamente">
            <span className="inline-flex items-center gap-1.5">
              <Lock strokeWidth={ICON_STROKE} className="size-4 shrink-0" aria-hidden />
              {lockMessage}
            </span>
          </AlertBanner>
        )}

        {existing?.status === 'devolvida' && existing.reviewNotes && (
          <ReviewCommentBox
            mode="readonly"
            fieldLabel="Parecer geral da coordenação"
            comment={existing.reviewNotes}
            reviewerName={reviewReviewer}
            createdAt={reviewDate}
          />
        )}

        {validationSummary.length > 0 && (
          <AlertBanner
            kind="error"
            title="Preencha os campos obrigatórios antes de submeter para revisão"
            onDismiss={() => setValidationSummary([])}
          >
            Pendências: {validationSummary.join(', ')}.
          </AlertBanner>
        )}

        {/* Corpo principal do formulário */}
        {loading ? (
          <div className="flex flex-col gap-5 rounded-[16px] border border-neutral-300 bg-white p-6 sm:p-8" aria-busy="true">
            <div className="h-7 w-52 animate-pulse rounded bg-primary-100" />
            <div className="grid gap-6 md:grid-cols-2">
              <div className="h-44 animate-pulse rounded-[12px] bg-primary-100" />
              <div className="flex flex-col gap-4">
                <div className="h-14 animate-pulse rounded bg-primary-100" />
                <div className="h-24 animate-pulse rounded bg-primary-100" />
              </div>
            </div>
          </div>
        ) : loadError ? (
          <AlertBanner
            kind="error"
            title="Não foi possível abrir a atividade"
            action={
              <Button size="sm" variant="primary" onClick={() => navigate('/painel')}>
                Voltar ao painel
              </Button>
            }
          >
            {loadError}
          </AlertBanner>
        ) : (
          <section className="flex flex-col gap-8 rounded-[16px] border border-neutral-400/70 bg-neutral-100/95 p-5 shadow-medium backdrop-blur-xs sm:p-8">
            {/* ETAPA 1 — INFORMAÇÕES INICIAIS */}
            {step === 'info' && (
              <div className="flex flex-col gap-8">
                {/* 1. Informações Iniciais */}
                <div className="flex flex-col gap-5">
                  <h2 className="subtitle-h3 font-semibold text-neutral-900">1. Informações Iniciais</h2>
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className={cn(isLocked && 'pointer-events-none opacity-60')}>
                      <CoverUpload
                        value={coverUrl}
                        onChange={(_file, url) => {
                          setCoverUrl(url ?? undefined)
                          markDirty()
                        }}
                      />
                    </div>
                    <div className="flex flex-col gap-5">
                      <TextInput
                        label="Título da Atividade"
                        required
                        placeholder="Ex: Caça aos Bits: Introdução aos Números Binários"
                        value={title}
                        error={errors.title}
                        disabled={isLocked}
                        onChange={(e) => {
                          setTitle(e.target.value)
                          markDirty()
                          clearFieldError('title')
                        }}
                      />
                      <Textarea
                        label="Resumo Pedagógico"
                        required
                        rows={3}
                        maxLength={280}
                        placeholder="Escreva um resumo breve de até 3 linhas"
                        value={summary}
                        error={errors.summary}
                        disabled={isLocked}
                        onChange={(e) => {
                          setSummary(e.target.value)
                          markDirty()
                          clearFieldError('summary')
                        }}
                      />
                    </div>
                  </div>

                  {fieldComments?.informacoes_iniciais && (
                    <ReviewCommentBox
                      mode="readonly"
                      fieldLabel="Informações Iniciais"
                      comment={fieldComments.informacoes_iniciais}
                      reviewerName={reviewReviewer}
                      createdAt={reviewDate}
                    />
                  )}
                </div>

                <hr className="border-neutral-300" />

                {/* 2. Parâmetros de Aplicação */}
                <div className="flex flex-col gap-5">
                  <h2 className="subtitle-h3 font-semibold text-neutral-900">2. Parâmetros de Aplicação</h2>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <SelectInput
                      label="Modalidade da Atividade"
                      required
                      placeholder="Selecione o tipo de modalidade"
                      options={MODALITY_OPTIONS}
                      value={type}
                      error={errors.type}
                      disabled={isLocked}
                      onChange={(val) => {
                        setType(val as ActivityType)
                        markDirty()
                        clearFieldError('type')
                      }}
                    />

                    <SelectInput
                      label="Tempo por aula"
                      required
                      placeholder="Selecione o tempo"
                      options={DURATION_OPTIONS}
                      value={durationMinutes}
                      error={errors.durationMinutes}
                      disabled={isLocked}
                      onChange={(val) => {
                        setDurationMinutes(val)
                        markDirty()
                        clearFieldError('durationMinutes')
                      }}
                    />

                    <SelectInput
                      label="Sequência Didática"
                      required
                      placeholder="Selecione a quantidade"
                      options={SEQUENCE_OPTIONS}
                      value={sequence}
                      error={errors.sequence}
                      disabled={isLocked}
                      onChange={(val) => {
                        setSequence(val)
                        markDirty()
                        clearFieldError('sequence')
                      }}
                    />
                  </div>

                  {fieldComments?.parametros && (
                    <ReviewCommentBox
                      mode="readonly"
                      fieldLabel="Parâmetros de Aplicação"
                      comment={fieldComments.parametros}
                      reviewerName={reviewReviewer}
                      createdAt={reviewDate}
                    />
                  )}
                </div>

                <hr className="border-neutral-300" />

                {/* 3. Conteúdo */}
                <div className="flex flex-col gap-5">
                  <h2 className="subtitle-h3 font-semibold text-neutral-900">3. Conteúdo</h2>

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <SelectInput
                      label="Nível Escolar Sugerido"
                      required
                      placeholder="Selecione o nível"
                      options={SCHOOL_LEVEL_OPTIONS}
                      value={schoolLevel}
                      error={errors.schoolLevel}
                      disabled={isLocked}
                      onChange={(val) => {
                        setSchoolLevel(val as SchoolLevel)
                        markDirty()
                        clearFieldError('schoolLevel')
                      }}
                    />

                    <SelectInput
                      label="Matéria Principal"
                      required
                      placeholder="Selecione a matéria"
                      options={SUBJECT_OPTIONS}
                      value={subject}
                      error={errors.subject}
                      disabled={isLocked}
                      onChange={(val) => {
                        setSubject(val)
                        markDirty()
                        clearFieldError('subject')
                      }}
                    />

                    {/* Pilares do Pensamento Computacional */}
                    <div className="flex flex-col gap-2">
                      <span className="body-small font-medium text-neutral-800">
                        Pilares do Pensamento Computacional <span className="text-danger-500">*</span>
                      </span>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {PILLARS.map((pillar) => {
                          const selected = pillars.includes(pillar)
                          return (
                            <button
                              key={pillar}
                              type="button"
                              aria-pressed={selected}
                              disabled={isLocked}
                              onClick={() => togglePillar(pillar)}
                              className={cn(
                                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border px-3 body-small font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary-300',
                                selected
                                  ? 'border-primary-600 bg-primary-600 text-neutral-100'
                                  : 'border-neutral-300 bg-white text-neutral-800 hover:border-primary-400',
                                isLocked && 'cursor-not-allowed opacity-50',
                              )}
                            >
                              {selected && <Check strokeWidth={ICON_STROKE} className="size-4" aria-hidden />}
                              {pillar}
                            </button>
                          )
                        })}
                      </div>
                      {errors.pillars && <p className="text-caption text-danger-500">{errors.pillars}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <MultiSelectInput
                      label="Códigos da BNCC"
                      placeholder="Selecione os códigos da BNCC"
                      options={BNCC_OPTIONS}
                      value={bnccCodes}
                      disabled={isLocked}
                      onChange={(vals) => {
                        setBnccCodes(vals)
                        markDirty()
                      }}
                    />

                    <MultiSelectInput
                      label="Conteúdos Relacionados"
                      placeholder="Selecione os conteúdos"
                      options={RELATED_CONTENTS_OPTIONS}
                      value={relatedContents}
                      disabled={isLocked}
                      onChange={(vals) => {
                        setRelatedContents(vals)
                        markDirty()
                      }}
                    />
                  </div>

                  {fieldComments?.conteudo && (
                    <ReviewCommentBox
                      mode="readonly"
                      fieldLabel="Conteúdo"
                      comment={fieldComments.conteudo}
                      reviewerName={reviewReviewer}
                      createdAt={reviewDate}
                    />
                  )}
                </div>
              </div>
            )}

            {/* ETAPA 2 — PLANO DE AULA (MARKDOWN) */}
            {step === 'plano' && (
              <div className="flex flex-col gap-5">
                <h2 className="subtitle-h3 font-semibold text-neutral-900">4. Plano de Aula</h2>

                <div className={cn(isLocked && 'pointer-events-none opacity-60')}>
                  <MarkdownEditor
                    label="Conteúdo do Plano de Aula"
                    required
                    minRows={14}
                    placeholder="Descreva objetivos, passo a passo da aula, mediação pedagógica, exemplos e avaliação usando Markdown..."
                    value={description}
                    error={errors.description}
                    onChange={(val) => {
                      setDescription(val)
                      markDirty()
                      clearFieldError('description')
                    }}
                  />
                </div>

                {fieldComments?.plano_de_aula && (
                  <ReviewCommentBox
                    mode="readonly"
                    fieldLabel="Plano de Aula"
                    comment={fieldComments.plano_de_aula}
                    reviewerName={reviewReviewer}
                    createdAt={reviewDate}
                  />
                )}
              </div>
            )}

            {/* ETAPA 3 — ARQUIVOS E MATERIAIS */}
            {step === 'arquivos' && (
              <div className="flex flex-col gap-6">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                  <div className="flex flex-col gap-4">
                    <div>
                      <h2 className="subtitle-h3 font-semibold text-neutral-900">5. Arquivos da Aula</h2>
                      <p className="body-small text-neutral-600">
                        Realize o upload dos arquivos necessários para aplicação
                      </p>
                    </div>
                    <FileUploadDropzone
                      files={files}
                      disabled={isLocked}
                      onChange={(nextFiles) => {
                        setFiles(nextFiles)
                        markDirty()
                      }}
                      onError={(messages) => toast.error('Erro no upload', messages[0])}
                    />
                  </div>

                  <div className="flex flex-col gap-4">
                    <div>
                      <h2 className="subtitle-h3 font-semibold text-neutral-900">6. Materiais para Aplicação</h2>
                      <p className="body-small text-neutral-600">
                        Liste recursos físicos ou digitais necessários na escola
                      </p>
                    </div>
                    <div className={cn(isLocked && 'pointer-events-none opacity-60')}>
                      <MaterialListInput
                        label="Materiais Necessários"
                        placeholder="Adicionar outro material"
                        value={materials}
                        onChange={(next) => {
                          setMaterials(next)
                          markDirty()
                        }}
                      />
                    </div>
                  </div>
                </div>

                {fieldComments?.arquivos_e_materiais && (
                  <ReviewCommentBox
                    mode="readonly"
                    fieldLabel="Arquivos e Materiais"
                    comment={fieldComments.arquivos_e_materiais}
                    reviewerName={reviewReviewer}
                    createdAt={reviewDate}
                  />
                )}
              </div>
            )}

            {/* Rodapé fixo do card de edição */}
            <footer className="flex flex-col-reverse items-stretch justify-end gap-3 border-t border-neutral-300 pt-6 sm:flex-row sm:items-center">
              <Button
                variant="ghost"
                size="lg"
                disabled={savingDraft || submitting}
                onClick={handleCancelClick}
              >
                Cancelar
              </Button>
              <Button
                variant="outline"
                size="lg"
                leftIcon={<Save strokeWidth={ICON_STROKE} />}
                isLoading={savingDraft}
                disabled={isLocked || submitting}
                onClick={handleSaveDraft}
              >
                Salvar rascunho
              </Button>
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Send strokeWidth={ICON_STROKE} />}
                isLoading={submitting}
                disabled={isLocked || savingDraft}
                onClick={handleSubmitForReview}
              >
                Submeter para revisão
              </Button>
            </footer>
          </section>
        )}
      </div>

      {/* Modal: Visualizar Preview em tempo real (S018) */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        size="xl"
        title="Pré-visualização da Atividade"
        description="Esta é a aparência aproximada de como o plano de aula será exibido ao público final (campos vazios ficam ocultos)."
        footer={<Button onClick={() => setPreviewOpen(false)}>Voltar para edição</Button>}
      >
        <ActivityDetailContent activity={previewActivity} showStatus isPreview />
      </Modal>

      {/* Modal: Histórico de Alterações (S020) */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        size="lg"
        title="Histórico de alterações"
        description={`Registro cronológico imutável de "${title || existing?.title || 'Atividade'}".`}
        footer={<Button onClick={() => setHistoryOpen(false)}>Fechar</Button>}
      >
        {historyItems === null ? (
          <div className="flex flex-col gap-3 py-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={`ed-hist-${i}`} className="h-14 animate-pulse rounded bg-primary-100" />
            ))}
          </div>
        ) : historyItems.length === 0 ? (
          <p className="py-6 text-center body-medium text-neutral-600">Nenhuma alteração registrada ainda.</p>
        ) : (
          <ol className="py-2">
            {historyItems.map((entry, idx) => (
              <HistoryTimelineItem
                key={entry.id}
                {...historyEntryToItem(entry)}
                isLast={idx === historyItems.length - 1}
              />
            ))}
          </ol>
        )}
      </Modal>

      {/* Confirmação de descarte ao cancelar com alterações pendentes */}
      <ConfirmModal
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => navigate('/painel')}
        kind="custom"
        tone="warning"
        title="Descartar alterações não salvas?"
        description="Os dados modificados desde o último salvamento serão perdidos."
        confirmLabel="Descartar e sair"
      />
    </InternalPageLayout>
  )
}