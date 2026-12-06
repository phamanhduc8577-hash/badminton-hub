interface RewardMarkProps {
  type: string
  isReached: boolean
  isClaimed?: boolean
  className?: string
}

const countOf = (type: string) => (type.endsWith('_2') ? 2 : type.endsWith('_3') ? 3 : 1)

/** Ô quà theo loại. Hình CSS, không gradient, không animation. */
export function RewardMark({ type, isReached, isClaimed = false, className = '' }: RewardMarkProps) {
  const drink = type.startsWith('REVIVE')
  const grip = type.startsWith('GRIP')
  const voucher = type.startsWith('DISCOUNT')
  const percent = voucher ? type.slice('DISCOUNT_'.length) : ''

  const tone = !isReached
    ? 'border-slate-200 bg-slate-50 text-slate-400'
    : isClaimed
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : drink
        ? 'border-sky-200 bg-sky-50 text-sky-800'
        : grip
          ? 'border-stone-300 bg-stone-100 text-stone-700'
          : voucher
            ? 'border-slate-300 bg-white text-slate-900'
            : 'border-slate-300 bg-slate-100 text-slate-800'

  return (
    <div
      className={`relative flex h-16 items-center justify-center overflow-hidden rounded-xl border ${tone} ${className}`}
      aria-hidden="true"
    >
      {voucher && (
        <>
          <span className="absolute top-1/2 left-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-inherit bg-white" />
          <span className="absolute top-1/2 right-0 h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border border-inherit bg-white" />
          <span className="text-2xl font-bold tabular-nums tracking-tight">{percent}%</span>
        </>
      )}
      {drink && (
        <span className="flex items-end gap-1.5">
          {Array.from({ length: countOf(type) }, (_, i) => (
            <span key={i} className="flex flex-col items-center gap-0.5">
              <span className="h-1 w-2 rounded-sm bg-current" />
              <span className="h-7 w-3.5 rounded-b-md border border-current bg-white/70" />
            </span>
          ))}
        </span>
      )}
      {grip && (
        <span className="flex items-center gap-1.5">
          {Array.from({ length: countOf(type) }, (_, i) => (
            <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-current">
              <span className="h-2.5 w-2.5 rounded-full border border-current" />
            </span>
          ))}
        </span>
      )}
      {!drink && !grip && !voucher && (
        <span className="flex items-end gap-1">
          <span className="h-8 w-3.5 rounded-t-full rounded-b-md border border-current bg-white/70" />
          <span className="h-8 w-3.5 rounded-t-full rounded-b-md border border-current bg-white/70" />
        </span>
      )}
    </div>
  )
}
