import { cn } from '@/lib/cn'

export interface BrandLogoProps {
  /** Altura da marca em px (largura proporcional ≈ 2:1). */
  height?: number
  /** `navy` (padrão, #141C4C) ou `white` para fundos escuros. */
  tone?: 'navy' | 'white'
  /** Exibe o nome do projeto ao lado da marca. */
  withWordmark?: boolean
  className?: string
  title?: string
}

/** Marca geométrica do projeto — quatro blocos com cantos elípticos opostos. */
export function BrandMark({ height = 40, tone = 'navy', title = 'Pensamento Computacional nas Escolas', className }: Omit<BrandLogoProps, 'withWordmark'>) {
  const width = Math.round((height * 1024) / 507)
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 1024 507"
      role="img"
      aria-label={title}
      className={cn('shrink-0', tone === 'navy' ? 'text-brand-mark' : 'text-white', className)}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>{title}</title>
      <rect x="0" y="0" width="320" height="229" />
      <path d="M455 0H1024V229H760A305 109 0 0 1 455 120Z" />
      <path d="M0 278H603V392A283 115 0 0 1 320 507H0Z" />
      <rect x="737" y="278" width="287" height="229" />
    </svg>
  )
}

export default function BrandLogo({ height = 40, tone = 'navy', withWordmark, className, title }: BrandLogoProps) {
  if (!withWordmark) return <BrandMark height={height} tone={tone} title={title} className={className} />

  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <BrandMark height={height} tone={tone} title={title} />
      <span
        className={cn(
          'flex flex-col font-display text-[13px] leading-[15px] font-semibold tracking-[0.2px]',
          tone === 'navy' ? 'text-primary-600' : 'text-white',
        )}
      >
        <span>Pensamento Computacional</span>
        <span className={tone === 'navy' ? 'text-primary-500' : 'text-white/70'}>nas Escolas</span>
      </span>
    </span>
  )
}
