interface RewardMarkProps {
  type: string
  isReached: boolean
  isClaimed?: boolean
  sealed?: boolean
  className?: string
}

const countOf = (type: string) => (type.endsWith('_2') ? 2 : type.endsWith('_3') ? 3 : 1)

function Bottle() {
  return (
    <svg viewBox="0 0 40 84" className="h-20 w-10" data-mark="bottle" aria-hidden="true">
      <rect x="14" y="2" width="12" height="8" rx="1.5" fill="currentColor" />
      <rect x="16" y="10" width="8" height="6" fill="currentColor" opacity="0.4" />
      <rect x="8" y="22" width="24" height="56" rx="7" fill="#fff" stroke="currentColor" strokeWidth="1.7" />
      <polygon points="15,16 25,16 31,24 9,24" fill="#fff" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <rect x="9" y="40" width="22" height="16" fill="currentColor" opacity="0.18" />
      <text x="20" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" fontFamily="sans-serif">
        R
      </text>
    </svg>
  )
}

function GripRoll() {
  return (
    <svg viewBox="0 0 72 52" className="h-12 w-16" data-mark="grip" aria-hidden="true">
      <path d="M40 16h26v14H42" fill="#fff" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="26" cy="26" r="18" fill="#fff" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="26" cy="26" r="6" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 18c7-5 18-5 28 0" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
      <path d="M11 26h30" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.4" />
      <path d="M12 34c7 5 18 5 28 0" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
    </svg>
  )
}

function Sock({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="4" y="22" width="36" height="16" rx="8" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="2" width="16" height="34" rx="5" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="2" width="16" height="8" rx="2" fill="currentColor" />
    </g>
  )
}

function Socks() {
  return (
    <svg viewBox="0 0 92 46" className="h-16 w-32" data-mark="socks" aria-hidden="true">
      <Sock x={0} />
      <Sock x={28} />
    </svg>
  )
}

function VoucherTicket({ percent }: { percent: string }) {
  return (
    <svg viewBox="0 0 280 96" className="h-24 w-full" data-mark="voucher" aria-hidden="true">
      <rect x="8" y="6" width="264" height="84" rx="12" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8" cy="48" r="8" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="272" cy="48" r="8" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <text x="108" y="30" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="1.6" fill="currentColor" fontFamily="sans-serif">
        VOUCHER
      </text>
      <text x="108" y="66" textAnchor="middle" fontSize="32" fontWeight="700" fill="currentColor" fontFamily="sans-serif">
        {percent}%
      </text>
      <line x1="196" y1="16" x2="196" y2="80" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.45" />
      <text x="234" y="42" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" fontFamily="sans-serif">
        SLOT
      </text>
      <g fill="currentColor" opacity="0.75">
        <rect x="214" y="50" width="2" height="16" />
        <rect x="218" y="50" width="1" height="16" />
        <rect x="221" y="50" width="3" height="16" />
        <rect x="226" y="50" width="1" height="16" />
        <rect x="229" y="50" width="2" height="16" />
        <rect x="233" y="50" width="1" height="16" />
        <rect x="236" y="50" width="3" height="16" />
        <rect x="241" y="50" width="2" height="16" />
        <rect x="245" y="50" width="1" height="16" />
        <rect x="248" y="50" width="2" height="16" />
      </g>
    </svg>
  )
}

/** Hộp đóng khi sealed. Mở ra thì hiện đúng món: chai, cuộn cán, vớ, hoặc tấm voucher. */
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
  const percent = voucher ? type.slice('DISCOUNT_'.length) : ''

  const tone = !isReached
    ? 'border-slate-200 bg-slate-100 text-slate-400'
    : isClaimed
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : 'border-slate-200 bg-slate-50 text-slate-800'

  if (sealed) {
    return (
      <div className={`flex h-24 items-center justify-center rounded-xl border ${tone} ${className}`} aria-hidden="true">
        <svg viewBox="0 0 88 72" className="h-[4.5rem] w-[5.5rem]" data-mark="box">
          <rect x="16" y="28" width="56" height="36" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10" y="14" width="68" height="16" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
          <rect x="39" y="14" width="10" height="50" fill="currentColor" />
          <rect x="10" y="18" width="68" height="6" fill="currentColor" />
        </svg>
      </div>
    )
  }

  if (voucher) {
    return (
      <div className={`flex h-24 items-center overflow-hidden rounded-xl border bg-white ${tone} ${className}`} aria-hidden="true">
        <VoucherTicket percent={percent} />
      </div>
    )
  }

  return (
    <div className={`flex h-24 items-end justify-center gap-2 rounded-xl border pb-2 ${tone} ${className}`} aria-hidden="true">
      {drink
        ? Array.from({ length: n }, (_, i) => <Bottle key={i} />)
        : grip
          ? Array.from({ length: n }, (_, i) => <GripRoll key={i} />)
          : <Socks />}
    </div>
  )
}
