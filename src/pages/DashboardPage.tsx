import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Archive,
  Check,
  ChevronDown,
  LayoutGrid,
  MessageSquareWarning,
  PencilLine,
  Plus,
  RotateCcw,
  SearchCheck,
  SearchX,
} from 'lucide-react'
import InternalPageLayout from '@/components/layout/InternalPageLayout'
import StatusTabBar, { type StatusTab } from '@/components/layout/StatusTabBar'
import ActivityCard from '@/components/domain/ActivityCard'
import NotificationsBell from '@/components/domain/NotificationsBell'
import type { ActivityActionId } from '@/components/domain/activityActions'
import ConfirmModal, { type ConfirmKind } from '@/components/overlays/ConfirmModal'
import AlertBanner from '@/components/ui/AlertBanner'
import Button from '@/components/ui/Button'
import FilterChip from '@/components/ui/FilterChip'
import IconButton from '@/components/ui/IconButton'
import SearchBar from '@/components/ui/SearchBar'
import SelectInput, { type SelectOption } from '@/components/ui/SelectInput'
import { useToast } from '@/components/ui/Toast'
import useDismiss from '@/components/ui/useDismiss'
import { useAuth } from '@/contexts/AuthContext'
import { activitiesService } from '@/services/activitiesService'
import type { Activity, ActivityStatus, ActivityType, SchoolLevel } from '@/types'
import { cn } from '@/lib/cn'
import { ICON_STROKE } from '@/lib/icons'

type PanelTab = 'todas' | ActivityStatus

type QuickChipDef =
  | { id: string; label: string; group: 'type'; value: ActivityType }
  | { id: string; label: string; group: 'duration'; value: number }
  | { id: string; label: string; group: 'subject'; value: string }
  | { id: string; label: string; group: 'pillar'; value: string }

const QUICK_CHIPS: QuickChipDef[] = [
  { id: 'type-desplugada', label: 'Desplugada', group: 'type', value: 'Desplugada' },
  { id: 'sub-mat', label: 'Matemática', group: 'subject', value: 'Matemática' },
  { id: 'type-plugada', label: 'Plugada', group: 'type', value: 'Plugada' },
  { id: 'dur-50', label: '1 aula (50 min)', group: 'duration', value: 50 },
  { id: 'dur-100', label: '2 aulas (100 min)', group: 'duration', value: 100 },
  { id: 'sub-port', label: 'Português', group: 'subject', value: 'Português' },
  { id: 'pil-alg', label: 'Algoritmos', group: 'pillar', value: 'Algoritmos' },
  { id: 'pil-abs', label: 'Abstração', group: 'pillar', value: 'Abstração' },
]

const SCHOOL_LEVEL_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todos os níveis' },
  { value: 'Educação Infantil', label: 'Educação Infantil' },
  { value: 'Anos Iniciais', label: 'Fundamental — Anos Iniciais' },
  { value: 'Anos Finais', label: 'Fundamental — Anos Finais' },
  { value: 'Ensino Médio', label: 'Ensino Médio' },
]

const PILLAR_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todos os pilares' },
  { value: 'Decomposição', label: 'Decomposição' },
  { value: 'Abstração', label: 'Abstração' },
  { value: 'Reconhecimento', label: 'Reconhecimento de Padrões' },
  { value: 'Algoritmos', label: 'Algoritmos' },
]

const BOLSISTA_VISIBLE_STATUSES: ActivityStatus[] = ['rascunho', 'em_revisao', 'devolvida', 'publicada']

function CardSkeleton() {
  return (
    <div aria-hidden className="flex h-[391px] flex-col gap-4 rounded-[10px] border-[1.5px] border-primary-200 bg-neutral-100 p-[17px]">
      <div className="h-[174px] animate-pulse rounded-[10px] bg-primary-200" />
      <div className="flex gap-2">
        <div className="h-6 w-20 animate-pulse rounded-[10px] bg-primary-100" />
        <div className="h-6 w-20 animate-pulse rounded-[10px] bg-primary-100" />
      </div>
      <div className="h-5 w-3/4 animate-pulse rounded bg-primary-100" />
      <div className="h-4 w-full animate-pulse rounded bg-primary-100" />
      <div className="mt-auto h-9 animate-pulse rounded-[8px] bg-primary-200" />
    </div>
  )
}

interface PendingConfirm {
  kind: ConfirmKind
  action: 'unpublish' | 'archive' | 'reactivate' | 'delete'
  activity: Activity
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, isAdmin, session } = useAuth()
  const toast = useToast()
  const popoverRef = useRef<HTMLDivElement>(null)

  const [activeTab, setActiveTab] = useState<PanelTab>('rascunho')
  const [search, setSearch] = useState('')
  const [selectedTypes, setSelectedTypes] = useState<ActivityType[]>([])
  const [selectedDurations, setSelectedDurations] = useState<number[]>([])
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([])
  const [selectedPillars, setSelectedPillars] = useState<string[]>([])
  const [selectedLevel, setSelectedLevel] = useState<SchoolLevel | ''>('')
  const [extraPillar, setExtraPillar] = useState('')
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)

  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [items, setItems] = useState<Activity[] | null>(null)
  const [error, setError] = useState(false)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null)

  const closePopover = useCallback(() => setMoreFiltersOpen(false), [])
  useDismiss(popoverRef, moreFiltersOpen, closePopover)

  // Se o perfil mudar para bolsista enquanto estiver na aba Arquivadas, volta para Rascunhos.
  useEffect(() => {
    if (!isAdmin && activeTab === 'arquivada') setActiveTab('rascunho')
  }, [isAdmin, activeTab])

  const combinedPillars = useMemo(() => {
    const set = new Set(selectedPillars)
    if (extraPillar) set.add(extraPillar)
    return Array.from(set)
  }, [selectedPillars, extraPillar])

  const hasAnyFilter =
    Boolean(search.trim()) ||
    selectedTypes.length > 0 ||
    selectedDurations.length > 0 ||
    selectedSubjects.length > 0 ||
    combinedPillars.length > 0 ||
    Boolean(selectedLevel)

  const loadCounts = useCallback(() => {
    activitiesService
      .listInternal()
      .then(({ items: all }) => setAllActivities(all))
      .catch(() => {})
  }, [])

  const loadFiltered = useCallback(() => {
    setError(false)
    setItems(null)

    const statuses: ActivityStatus[] | undefined =
      activeTab === 'todas' ? (isAdmin ? undefined : BOLSISTA_VISIBLE_STATUSES) : [activeTab]

    activitiesService
      .listInternal({
        search: search.trim() || undefined,
        types: selectedTypes.length ? selectedTypes : undefined,
        durationMinutes: selectedDurations.length ? selectedDurations : undefined,
        subjects: selectedSubjects.length ? selectedSubjects : undefined,
        schoolLevels: selectedLevel ? [selectedLevel] : undefined,
        pillars: combinedPillars.length ? combinedPillars : undefined,
        statuses,
      })
      .then(({ items: data }) => setItems(data))
      .catch(() => setError(true))
  }, [activeTab, isAdmin, search, selectedTypes, selectedDurations, selectedSubjects, selectedLevel, combinedPillars])

  useEffect(() => {
    loadCounts()
  }, [loadCounts])

  useEffect(() => {
    const timer = window.setTimeout(loadFiltered, search ? 180 : 0)
    return () => window.clearTimeout(timer)
  }, [loadFiltered, search])

  const counts = useMemo(() => {
    const visible = isAdmin ? allActivities : allActivities.filter((a) => a.status !== 'arquivada')
    return {
      todas: visible.length,
      rascunho: allActivities.filter((a) => a.status === 'rascunho').length,
      em_revisao: allActivities.filter((a) => a.status === 'em_revisao').length,
      devolvida: allActivities.filter((a) => a.status === 'devolvida').length,
      publicada: allActivities.filter((a) => a.status === 'publicada').length,
      arquivada: allActivities.filter((a) => a.status === 'arquivada').length,
    }
  }, [allActivities, isAdmin])

  const tabs = useMemo<StatusTab[]>(() => {
    const base: StatusTab[] = [
      { id: 'todas', label: 'Todas', icon: LayoutGrid, count: counts.todas },
      { id: 'rascunho', label: 'Rascunhos', icon: PencilLine, count: counts.rascunho },
      { id: 'em_revisao', label: 'Em revisão', icon: SearchCheck, count: counts.em_revisao },
      { id: 'devolvida', label: 'Devolvidas', icon: MessageSquareWarning, count: counts.devolvida },
      { id: 'publicada', label: 'Publicadas', icon: Check, count: counts.publicada },
    ]
    if (isAdmin) {
      base.push({ id: 'arquivada', label: 'Arquivadas', icon: Archive, count: counts.arquivada })
    }
    return base
  }, [counts, isAdmin])

  const toggleInList = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

  const isChipSelected = (chip: QuickChipDef) => {
    switch (chip.group) {
      case 'type':
        return selectedTypes.includes(chip.value)
      case 'duration':
        return selectedDurations.includes(chip.value)
      case 'subject':
        return selectedSubjects.includes(chip.value)
      case 'pillar':
        return selectedPillars.includes(chip.value)
    }
  }

  const handleChipToggle = (chip: QuickChipDef) => {
    switch (chip.group) {
      case 'type':
        setSelectedTypes((prev) => toggleInList(prev, chip.value))
        break
      case 'duration':
        setSelectedDurations((prev) => toggleInList(prev, chip.value))
        break
      case 'subject':
        setSelectedSubjects((prev) => toggleInList(prev, chip.value))
        break
      case 'pillar':
        setSelectedPillars((prev) => toggleInList(prev, chip.value))
        break
    }
  }

  const clearAllFilters = () => {
    setSearch('')
    setSelectedTypes([])
    setSelectedDurations([])
    setSelectedSubjects([])
    setSelectedPillars([])
    setSelectedLevel('')
    setExtraPillar('')
    setMoreFiltersOpen(false)
  }

  const handleCardAction = (action: ActivityActionId, activity: Activity) => {
    switch (action as string) {
      case 'unpublish':
      case 'despublicar':
        setPendingConfirm({ kind: 'unpublish', action: 'unpublish', activity })
        break
      case 'archive':
      case 'arquivar':
        setPendingConfirm({ kind: 'archive', action: 'archive', activity })
        break
      case 'reactivate':
      case 'reativar':
        setPendingConfirm({ kind: 'custom', action: 'reactivate', activity })
        break
      case 'delete':
      case 'excluir':
        setPendingConfirm({ kind: 'delete', action: 'delete', activity })
        break
      case 'edit':
      case 'editar':
        navigate(`/painel/atividade/${activity.id}/editar`)
        break
      case 'review':
      case 'revisar':
        navigate(`/painel/atividade/${activity.id}/revisar`)
        break
      default:
        navigate(`/atividade/${activity.id}`)
    }
  }

  const executeConfirm = async () => {
    if (!pendingConfirm || !user) return
    const actor = { id: user.id, name: user.name }
    const { action, activity } = pendingConfirm

    try {
      if (action === 'unpublish') {
        await activitiesService.unpublish(activity.id, actor)
        toast.success('Atividade despublicada', `"${activity.title}" voltou para Rascunhos.`)
      } else if (action === 'archive') {
        await activitiesService.archive(activity.id, actor)
        toast.success('Atividade arquivada', `"${activity.title}" foi movida para Arquivadas.`)
      } else if (action === 'reactivate') {
        await activitiesService.reactivate(activity.id, actor)
        toast.success('Atividade reativada', `"${activity.title}" voltou para Rascunhos.`)
      } else if (action === 'delete') {
        await activitiesService.softDelete(activity.id, actor)
        toast.success('Atividade excluída', `"${activity.title}" foi removida das listagens.`)
      }
      loadCounts()
      loadFiltered()
    } catch (err) {
      toast.error('Erro ao executar ação', err instanceof Error ? err.message : 'Tente novamente.')
      throw err
    }
  }

  return (
    <InternalPageLayout>
      <div className="mx-auto flex w-full max-w-[1140px] flex-col gap-6 pb-12">
        {/* Cabeçalho do Painel */}
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h1 className="title-h2 text-neutral-900">Painel de Atividades</h1>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Pesquise por..."
              label="Pesquisar atividades no painel"
              className="sm:w-[260px] lg:w-[290px]"
            />

            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Plus strokeWidth={ICON_STROKE} />}
                onClick={() => navigate('/painel/atividade/nova')}
                className="flex-1 sm:flex-none"
              >
                Nova Atividade
              </Button>
              <NotificationsBell />
            </div>
          </div>
        </header>

        {/* Barra de abas por etapa */}
        <StatusTabBar
          tabs={tabs}
          value={activeTab}
          onChange={(id) => setActiveTab(id as PanelTab)}
          label="Etapas das atividades"
        />

        {/* Filtros rápidos + extras */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="mr-1 body-small font-semibold text-neutral-800">Filtro rápido:</span>

          {QUICK_CHIPS.map((chip) => (
            <FilterChip
              key={chip.id}
              label={chip.label}
              selected={isChipSelected(chip)}
              onToggle={() => handleChipToggle(chip)}
            />
          ))}

          <div ref={popoverRef} className="relative">
            <IconButton
              label="Mais filtros"
              icon={
                <ChevronDown
                  strokeWidth={ICON_STROKE}
                  className={cn('transition-transform duration-200', moreFiltersOpen && 'rotate-180')}
                />
              }
              aria-expanded={moreFiltersOpen}
              onClick={() => setMoreFiltersOpen((prev) => !prev)}
            />
            {(selectedLevel || extraPillar) && (
              <span
                aria-hidden
                className="pointer-events-none absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-secondary-500 ring-2 ring-neutral-100"
              />
            )}

            {moreFiltersOpen && (
              <div
                role="dialog"
                aria-label="Filtros adicionais"
                className="absolute right-0 z-30 mt-2 flex w-[min(320px,calc(100vw-2.5rem))] animate-pop-in flex-col gap-4 rounded-[16px] border border-neutral-200 bg-white p-4 shadow-overlay sm:left-0 sm:right-auto"
              >
                <p className="body-small font-semibold text-primary-600">Refinar busca</p>

                <SelectInput
                  label="Nível escolar"
                  options={SCHOOL_LEVEL_OPTIONS}
                  value={selectedLevel}
                  onChange={(val) => setSelectedLevel(val as SchoolLevel | '')}
                  placeholder="Todos os níveis"
                />

                <SelectInput
                  label="Pilar do Pensamento Computacional"
                  options={PILLAR_OPTIONS}
                  value={extraPillar}
                  onChange={setExtraPillar}
                  placeholder="Todos os pilares"
                />

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSelectedLevel('')
                      setExtraPillar('')
                    }}
                  >
                    Limpar extras
                  </Button>
                  <Button size="sm" variant="primary" onClick={closePopover}>
                    Aplicar
                  </Button>
                </div>
              </div>
            )}
          </div>

          {hasAnyFilter && (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RotateCcw strokeWidth={ICON_STROKE} />}
              onClick={clearAllFilters}
              className="ml-auto"
            >
              Limpar filtros
            </Button>
          )}
        </div>

        {/* Grade de atividades */}
        {error ? (
          <AlertBanner
            kind="error"
            title="Não foi possível carregar as atividades"
            action={
              <Button size="sm" variant="outline" onClick={loadFiltered}>
                Tentar novamente
              </Button>
            }
          >
            Tente novamente em instantes.
          </AlertBanner>
        ) : items === null ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <CardSkeleton key={`panel-skel-${index}`} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-[16px] border border-neutral-200 bg-white px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-primary-100 text-primary-600">
              <SearchX strokeWidth={ICON_STROKE} className="size-7" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="title-h4 text-primary-800">
                {hasAnyFilter ? 'Nenhuma atividade encontrada com estes termos' : 'Nenhuma atividade nesta etapa'}
              </h2>
              <p className="body-small text-neutral-600">
                {hasAnyFilter
                  ? 'Tente ajustar sua busca ou remover alguns filtros aplicados.'
                  : 'Quando houver atividades com este status, elas aparecerão listadas aqui.'}
              </p>
            </div>
            {hasAnyFilter ? (
              <Button variant="outline" leftIcon={<RotateCcw strokeWidth={ICON_STROKE} />} onClick={clearAllFilters}>
                Limpar filtros
              </Button>
            ) : (
              activeTab === 'rascunho' && (
                <Button variant="primary" leftIcon={<Plus strokeWidth={ICON_STROKE} />} onClick={() => navigate('/painel/atividade/nova')}>
                  Criar nova atividade
                </Button>
              )
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Lista de atividades">
            {items.map((activity) => {
              const cardVariant = activity.status === 'em_revisao' ? 'review' : 'internal'
              return (
                <li key={activity.id} className="h-full">
                  <ActivityCard
                    activity={activity}
                    variant={cardVariant}
                    viewerRole={session}
                    onAction={handleCardAction}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Modal de confirmação de ações administrativas */}
      <ConfirmModal
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={executeConfirm}
        kind={pendingConfirm?.kind ?? 'custom'}
        subject={pendingConfirm?.activity.title ?? ''}
        title={pendingConfirm?.action === 'reactivate' ? 'Reativar atividade?' : undefined}
        description={
          pendingConfirm?.action === 'reactivate' ? (
            <>
              "<strong className="font-medium text-on-surface">{pendingConfirm.activity.title}</strong>" voltará para a
              aba Rascunhos e poderá ser editada e submetida novamente.
            </>
          ) : undefined
        }
        confirmLabel={pendingConfirm?.action === 'reactivate' ? 'Reativar' : undefined}
        tone={pendingConfirm?.action === 'reactivate' ? 'primary' : undefined}
      />
    </InternalPageLayout>
  )
}