interface RewardMarkProps {
  type: string
  isReached: boolean
  isClaimed?: boolean
  sealed?: boolean
  className?: string
}

const countOf = (type: string) => (type.endsWith('_2') ? 2 : type.endsWith('_3') ? 3 : 1)

/** Hộp đóng khi chưa mở. Món quà chỉ hiện khi sealed=false. */
export function RewardMark({
  type,
  isReached,
  isClaimed = false,
  sealed = false,
  className = '',
}: RewardMarkProps) {
  const drink = type.startsWith('REVIVE')
  const grip = type.startsWith('GRIP')
  const voucher = type.startsWith('DISCOUNT')
  const n = countOf(type)
  const main = voucher ? `${type.slice('DISCOUNT_'.length)}%` : drink || grip ? `×${n}` : 'Vớ'
  const sub = drink ? 'Revive' : grip ? 'Quấn' : voucher ? 'Giảm' : 'Yonex'

  const tone = !isReached
    ? 'border-slate-200 bg-slate-100 text-slate-400'
    : isClaimed
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : 'border-slate-200 bg-slate-50 text-slate-800'

  return (
    <div
      className={`flex h-24 items-center justify-center rounded-xl border ${tone} ${className}`}
      aria-hidden="true"
    >
      <div className="relative h-[4.5rem] w-[5.5rem]">
        <svg viewBox="0 0 88 72" className="absolute inset-0 h-full w-full">
          {sealed ? (
            <>
              <rect x="16" y="28" width="56" height="36" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
              <rect x="10" y="14" width="68" height="16" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
              <rect x="39" y="14" width="10" height="50" fill="currentColor" />
              <rect x="10" y="18" width="68" height="6" fill="currentColor" />
            </>
          ) : (
            <>
              <rect x="16" y="32" width="56" height="32" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
              <rect x="12" y="2" width="64" height="14" rx="3" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
              <rect x="39" y="2" width="10" height="14" fill="currentColor" />
            </>
          )}
        </svg>
        {!sealed && (
          <div className="absolute inset-x-0 bottom-2.5 text-center">
            <div className="text-sm font-bold tabular-nums leading-none">{main}</div>
            <div className="mt-0.5 text-[10px] font-semibold leading-none opacity-75">{sub}</div>
          </div>
        )}
      </div>
    </div>
  )
}
