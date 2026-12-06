import { useId } from 'react'
import gripUrl from '../assets/rewards/grip.webp'
import reviveUrl from '../assets/rewards/revive.webp'
import socksUrl from '../assets/rewards/yonex-socks.webp'

interface RewardMarkProps {
  type: string
  isReached: boolean
  isClaimed?: boolean
  sealed?: boolean
  className?: string
}

const countOf = (type: string) => (type.endsWith('_2') ? 2 : type.endsWith('_3') ? 3 : 1)

const uidOf = (raw: string) => raw.replace(/:/g, '')

type BoxColors = {
  hi: string
  mid: string
  lo: string
  side: string
  lidHi: string
  goldHi: string
  gold: string
  goldLo: string
  cavityTop: string
  cavityBot: string
}

function boxColors(claimed: boolean): BoxColors {
  if (claimed) {
    return {
      hi: '#6ee7b7',
      mid: '#059669',
      lo: '#064e3b',
      side: '#047857',
      lidHi: '#d1fae5',
      goldHi: '#fef9c3',
      gold: '#fbbf24',
      goldLo: '#b45309',
      cavityTop: '#064e3b',
      cavityBot: '#022c22',
    }
  }
  return {
    hi: '#fda4af',
    mid: '#e11d48',
    lo: '#881337',
    side: '#be123c',
    lidHi: '#ffe4e6',
    goldHi: '#fef9c3',
    gold: '#fbbf24',
    goldLo: '#b45309',
    cavityTop: '#4c0519',
    cavityBot: '#2a0410',
  }
}

function SealedBox({ colors, sparkle }: { colors: BoxColors; sparkle: boolean }) {
  const uid = uidOf(useId())
  const body = `${uid}-body`
  const lid = `${uid}-lid`
  const gold = `${uid}-gold`
  const bow = `${uid}-bow`
  return (
    <svg viewBox="0 0 280 200" className="h-full w-full overflow-visible" data-mark="box" aria-hidden="true">
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor={colors.hi} />
          <stop offset="0.45" stopColor={colors.mid} />
          <stop offset="1" stopColor={colors.lo} />
        </linearGradient>
        <linearGradient id={lid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.lidHi} />
          <stop offset="0.45" stopColor={colors.hi} />
          <stop offset="1" stopColor={colors.mid} />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors.goldLo} />
          <stop offset="0.45" stopColor={colors.goldHi} />
          <stop offset="1" stopColor={colors.gold} />
        </linearGradient>
        <linearGradient id={bow} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.goldHi} />
          <stop offset="0.55" stopColor={colors.gold} />
          <stop offset="1" stopColor={colors.goldLo} />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="188" rx="96" ry="8" fill="#0f172a" opacity="0.18" />
      {/* Thân hộp + cạnh tạo khối */}
      <rect x="48" y="84" width="184" height="98" rx="12" fill={`url(#${body})`} />
      <path d="M206 84h14c7 0 12 5 12 12v74c0 7-5 12-12 12h-14V84z" fill={colors.side} opacity="0.45" />
      {/* Bóng đổ dưới nắp */}
      <rect x="48" y="94" width="184" height="10" fill="#0f172a" opacity="0.18" />
      {/* Ruy băng dọc thân */}
      <rect x="123" y="84" width="34" height="98" fill={`url(#${gold})`} />
      <rect x="123" y="84" width="4" height="98" fill="#fff" opacity="0.35" />
      {/* Nắp hộp */}
      <rect x="34" y="60" width="212" height="36" rx="9" fill={`url(#${lid})`} />
      <rect x="34" y="60" width="212" height="8" rx="4" fill="#fff" opacity="0.42" />
      <rect x="123" y="60" width="34" height="36" fill={`url(#${gold})`} />
      <rect x="34" y="72" width="212" height="12" fill={`url(#${gold})`} opacity="0.92" />
      {/* Nơ */}
      <path d="M136 58c-22-28-58-24-54-4 3 14 30 14 54 4z" fill={`url(#${bow})`} />
      <path d="M144 58c22-28 58-24 54-4-3 14-30 14-54 4z" fill={`url(#${bow})`} />
      <path d="M128 64c-16 14-22 28-14 38" fill="none" stroke={colors.gold} strokeWidth="7" strokeLinecap="round" />
      <path d="M152 64c16 14 22 28 14 38" fill="none" stroke={colors.goldLo} strokeWidth="7" strokeLinecap="round" />
      <circle cx="140" cy="58" r="11" fill={`url(#${bow})`} stroke={colors.goldLo} strokeWidth="1.5" />
      <circle cx="137" cy="55" r="3.5" fill="#fff" opacity="0.65" />
      {sparkle && (
        <g fill={colors.gold}>
          <path d="M44 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" opacity="0.9" />
          <path d="M236 28l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" opacity="0.85" />
          <circle cx="248" cy="54" r="3" opacity="0.7" />
        </g>
      )}
    </svg>
  )
}

function OpenBoxBack({ colors }: { colors: BoxColors }) {
  const uid = uidOf(useId())
  const lid = `${uid}-lid`
  const gold = `${uid}-gold`
  const cavity = `${uid}-cavity`
  return (
    <svg viewBox="0 0 280 210" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={lid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.lidHi} />
          <stop offset="0.5" stopColor={colors.hi} />
          <stop offset="1" stopColor={colors.mid} />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors.goldLo} />
          <stop offset="0.45" stopColor={colors.goldHi} />
          <stop offset="1" stopColor={colors.gold} />
        </linearGradient>
        <linearGradient id={cavity} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.cavityTop} />
          <stop offset="1" stopColor={colors.cavityBot} />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="198" rx="104" ry="8" fill="#0f172a" opacity="0.18" />
      {/* Nắp mở nghiêng phía sau */}
      <g transform="rotate(-20 140 38)">
        <rect x="36" y="4" width="208" height="34" rx="8" fill={`url(#${lid})`} />
        <rect x="36" y="14" width="208" height="12" fill={`url(#${gold})`} />
        <rect x="123" y="4" width="34" height="34" fill={`url(#${gold})`} />
      </g>
      {/* Lòng hộp tối tạo chiều sâu để món quà nổi bật */}
      <path d="M46 118l14-22h160l14 22v34H46v-34z" fill={`url(#${cavity})`} />
      <path d="M60 96h160l14 22H46l14-22z" fill={colors.hi} opacity="0.22" />
    </svg>
  )
}

function OpenBoxFront({ colors }: { colors: BoxColors }) {
  const uid = uidOf(useId())
  const body = `${uid}-fbody`
  const gold = `${uid}-fgold`
  return (
    <svg viewBox="0 0 280 210" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor={colors.hi} />
          <stop offset="0.42" stopColor={colors.mid} />
          <stop offset="1" stopColor={colors.lo} />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors.goldLo} />
          <stop offset="0.45" stopColor={colors.goldHi} />
          <stop offset="1" stopColor={colors.gold} />
        </linearGradient>
      </defs>
      {/* Thành trước hộp che phần đáy món quà */}
      <path d="M42 134h196v48c0 9-7 15-16 15H58c-9 0-16-6-16-15v-48z" fill={`url(#${body})`} />
      <path d="M212 134h26v48c0 9-7 15-16 15h-10v-63z" fill={colors.side} opacity="0.45" />
      <rect x="123" y="134" width="34" height="63" fill={`url(#${gold})`} />
      <rect x="123" y="134" width="4" height="63" fill="#fff" opacity="0.35" />
      <rect x="42" y="134" width="196" height="7" fill="#fff" opacity="0.32" />
    </svg>
  )
}

function ProductPhotos({
  n,
  src,
  mark,
  rounded = false,
}: {
  n: number
  src: string
  mark: string
  rounded?: boolean
}) {
  const width = n === 1 ? 'max-w-[74%]' : n === 2 ? 'max-w-[48%]' : 'max-w-[36%]'
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <img
          key={i}
          src={src}
          alt=""
          data-mark={mark}
          className={`h-full w-auto object-contain drop-shadow-[0_10px_12px_rgba(15,23,42,0.35)] ${
            rounded ? 'rounded-xl border border-white/70' : ''
          } ${width} ${i ? '-ml-[14%]' : ''}`}
        />
      ))}
    </>
  )
}

function voucherLook(percent: string) {
  const n = Number(percent)
  if (n >= 40) {
    return {
      wrap: 'from-amber-500 via-yellow-400 to-orange-500',
      stub: 'bg-stone-950/85 text-amber-300',
      ink: 'text-stone-950',
      pill: 'bg-stone-950 text-amber-300',
      stamp: 'ĐẶC QUYỀN',
    }
  }
  if (n >= 38) {
    return {
      wrap: 'from-emerald-500 via-teal-400 to-cyan-400',
      stub: 'bg-teal-950/80 text-lime-200',
      ink: 'text-white',
      pill: 'bg-white/25 text-white',
      stamp: 'SIÊU GIẢM',
    }
  }
  if (n >= 35) {
    return {
      wrap: 'from-fuchsia-600 via-pink-500 to-amber-400',
      stub: 'bg-fuchsia-950/80 text-pink-100',
      ink: 'text-white',
      pill: 'bg-white/25 text-white',
      stamp: 'VIP',
    }
  }
  if (n >= 30) {
    return {
      wrap: 'from-rose-600 via-orange-500 to-amber-400',
      stub: 'bg-rose-950/80 text-amber-100',
      ink: 'text-white',
      pill: 'bg-white/25 text-white',
      stamp: 'TRỢ GIÁ',
    }
  }
  if (n >= 25) {
    return {
      wrap: 'from-indigo-600 via-violet-500 to-fuchsia-400',
      stub: 'bg-indigo-950/80 text-violet-100',
      ink: 'text-white',
      pill: 'bg-white/25 text-white',
      stamp: 'VÀNG',
    }
  }
  if (n >= 20) {
    return {
      wrap: 'from-sky-600 via-cyan-500 to-teal-300',
      stub: 'bg-sky-950/80 text-cyan-100',
      ink: 'text-white',
      pill: 'bg-white/25 text-white',
      stamp: 'BẠC',
    }
  }
  return {
    wrap: 'from-amber-500 via-orange-400 to-rose-400',
    stub: 'bg-orange-950/80 text-amber-100',
    ink: 'text-white',
    pill: 'bg-white/25 text-white',
    stamp: 'ĐỒNG',
  }
}

function VoucherTicket({ percent }: { percent: string }) {
  const look = voucherLook(percent)
  return (
    <div
      data-mark="voucher"
      className={`relative flex h-[5.25rem] w-full items-stretch overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-br shadow-[0_14px_24px_-12px_rgba(15,23,42,0.65)] ${look.wrap}`}
    >
      <span className="pointer-events-none absolute -left-3 top-0 h-full w-10 rotate-12 bg-white/25" />
      <span className="pointer-events-none absolute right-14 -top-4 h-14 w-14 rounded-full bg-white/15" />
      <div className={`relative flex min-w-0 flex-1 flex-col justify-center pl-4 pr-2 text-left ${look.ink}`}>
        <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-[0.16em] ${look.pill}`}>
          VOUCHER SLOT
        </span>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="text-[2.1rem] font-black leading-none tabular-nums drop-shadow-xs">{percent}%</span>
          <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-90">GIẢM</span>
        </div>
      </div>
      <div className={`flex w-[3.25rem] items-center justify-center border-l border-dashed border-white/60 ${look.stub}`}>
        <span className="text-[8.5px] font-black tracking-wider [writing-mode:vertical-rl]">{look.stamp}</span>
      </div>
      <i className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white/90" />
      <i className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white/90" />
    </div>
  )
}

/** Hộp đóng khi sealed. Mở ra thì món nằm trong hộp: ảnh chai, cuộn cán, vớ, hoặc voucher. */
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
  const colors = boxColors(isClaimed)

  const gift = voucher ? (
    <VoucherTicket percent={percent} />
  ) : grip ? (
    <ProductPhotos n={n} src={gripUrl} mark="grip" rounded />
  ) : (
    <ProductPhotos n={drink ? n : 1} src={drink ? reviveUrl : socksUrl} mark={drink ? 'bottle' : 'socks'} />
  )

  return (
    <div
      className={`relative mx-auto w-full ${sealed ? 'h-32 max-w-[11.5rem]' : 'h-56 max-w-[18rem]'} ${
        isReached ? '' : 'grayscale opacity-70'
      } ${className}`}
      aria-hidden="true"
    >
      {sealed ? (
        <SealedBox colors={colors} sparkle={isReached && !isClaimed} />
      ) : (
        <>
          <OpenBoxBack colors={colors} />
          <div className={`absolute inset-x-[17%] top-[16%] flex items-end justify-center ${voucher ? 'bottom-[31%]' : 'bottom-[27%]'}`}>
            {gift}
          </div>
          <OpenBoxFront colors={colors} />
        </>
      )}
    </div>
  )
}
