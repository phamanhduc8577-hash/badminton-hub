import React from 'react'
import { CheckCircle2, Circle, Loader2, MoreHorizontal, Clock, Tag } from 'lucide-react'
import { DuckMascot } from '../DuckMascot'
import { HostParticipant, PlayerSetStats, formatVnd, participantDisplayName, paymentMethodLabel } from './hostUtils'

interface RosterCardProps {
  participant: HostParticipant
  index: number
  stats: PlayerSetStats
  /** Có thao tác đang chờ server cho riêng người này */
  pending: boolean
  onCheckin: (p: HostParticipant) => void
  onRequestCancelCheckin: (p: HostParticipant) => void
  onSettle: (p: HostParticipant) => void
  onOpenMenu: (p: HostParticipant) => void
}

/** Thẻ điểm danh 1 người chơi cho màn hình điện thoại (dưới md) */
export const RosterCard: React.FC<RosterCardProps> = ({
  participant: p,
  index,
  stats,
  pending,
  onCheckin,
  onRequestCancelCheckin,
  onSettle,
  onOpenMenu,
}) => {
  const name = participantDisplayName(p, index)
  const isCheckedIn = p.checkinStatus === 'CHECKED_IN'
  const isAbsent = p.checkinStatus === 'ABSENT'
  const isPaid = p.paymentStatus === 'PAID'
  const hasDeposit = p.isGuest && Number(p.depositAmount) > 0 && p.depositStatus !== 'NONE'

  return (
    <article
      data-testid={`roster-card-${p.id}`}
      aria-label={name}
      aria-busy={pending || undefined}
      className={`rounded-2xl border bg-white p-3.5 space-y-3 shadow-xs ${
        isPaid ? 'border-emerald-200' : isCheckedIn ? 'border-slate-300' : 'border-slate-200'
      }`}
    >
      {/* Tên + nhãn + menu */}
      <div className="flex items-start gap-3">
        <DuckMascot
          src={p.avatarUrl || '/duck-mascot.png'}
          size={38}
          rounded="xl"
          className="shrink-0 border border-slate-200"
        />
        <div className="min-w-0 flex-1">
          <span className="font-semibold text-slate-900 text-sm leading-snug block truncate">{name}</span>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
            <span className={`font-medium ${p.isGuest ? 'text-amber-700' : 'text-slate-700'}`}>
              {p.isGuest ? 'Vãng lai' : 'Cố định'}
            </span>
            <span className="text-slate-300">•</span>
            <span>{p.gender === 'FEMALE' ? 'Nữ' : 'Nam'}</span>
            <span className="text-slate-300">•</span>
            <span>{stats.totalSets > 0 ? `${stats.totalSets} set` : '0 set'}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenMenu(p)}
          aria-label={`Thao tác khác cho ${name}`}
          className="min-h-9 min-w-9 -mr-1 -mt-1 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition shrink-0 cursor-pointer"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Thông tin phụ trợ */}
      {(p.slotWindow || p.durationHours || p.adjustmentAmount !== 0 || hasDeposit || isAbsent) && (
        <div className="space-y-1 text-xs text-slate-600 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
          {p.slotWindow ? (
            <p className="flex items-center gap-1.5 text-slate-700">
              <Clock size={12} className="text-slate-400 shrink-0" />
              <span>Khung giờ: {p.slotWindow}</span>
            </p>
          ) : p.durationHours ? (
            <p className="flex items-center gap-1.5 text-slate-700">
              <Clock size={12} className="text-slate-400 shrink-0" />
              <span>Đánh {p.durationHours}h</span>
            </p>
          ) : null}
          {p.adjustmentAmount !== 0 && (
            <p className={`flex items-center gap-1.5 font-medium ${p.adjustmentAmount < 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
              <Tag size={12} className="shrink-0" />
              <span>
                {p.adjustmentReason ? `${p.adjustmentReason}: ` : 'Điều chỉnh: '}
                {p.adjustmentAmount > 0 ? '+' : ''}
                {formatVnd(p.adjustmentAmount)}
              </span>
            </p>
          )}
          {hasDeposit && (
            <p
              className={`flex items-center gap-1.5 font-medium ${
                p.depositStatus === 'PAID'
                  ? 'text-emerald-700'
                  : p.depositStatus === 'FORFEITED'
                  ? 'text-purple-700'
                  : 'text-amber-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  p.depositStatus === 'PAID'
                    ? 'bg-emerald-500'
                    : p.depositStatus === 'FORFEITED'
                    ? 'bg-purple-500'
                    : 'bg-amber-500'
                }`}
              />
              <span>
                {p.depositStatus === 'PAID'
                  ? `Đã nhận cọc ${formatVnd(p.depositAmount)}`
                  : p.depositStatus === 'FORFEITED'
                  ? 'Cọc đã vào quỹ'
                  : p.depositStatus === 'REFUNDED'
                  ? 'Đã hoàn cọc'
                  : `Chờ duyệt cọc ${formatVnd(p.depositAmount)}`}
              </span>
            </p>
          )}
          {isAbsent && <p className="text-rose-700 font-medium">Đã hủy lượt (giữ cọc)</p>}
        </div>
      )}

      {/* Điểm danh + số tiền */}
      <div className="flex items-stretch gap-2">
        {!isAbsent && (
          <button
            type="button"
            aria-pressed={isCheckedIn}
            aria-label={`Điểm danh ${name}: ${isCheckedIn ? 'Đã đến' : 'Chưa đến'}`}
            disabled={pending}
            onClick={() => (isCheckedIn ? onRequestCancelCheckin(p) : onCheckin(p))}
            className={`min-h-11 flex-1 rounded-xl border px-3 inline-flex items-center justify-center gap-2 text-xs font-semibold transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 ${
              isCheckedIn
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-700 shadow-2xs hover:bg-slate-50'
            }`}
          >
            {pending ? (
              <>
                <Loader2 size={16} className="animate-spin text-slate-400" />
                <span>Đang lưu...</span>
              </>
            ) : isCheckedIn ? (
              <>
                <CheckCircle2 size={16} className="text-emerald-600" />
                <span>Đã đến</span>
              </>
            ) : (
              <>
                <Circle size={16} className="text-slate-400" />
                <span>Chưa đến</span>
              </>
            )}
          </button>
        )}

        <div className="flex-1 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-right">
          <span className="block text-[11px] font-medium text-slate-500">{isPaid ? 'Đã thu' : 'Còn thu'}</span>
          <span className="block text-sm font-semibold text-slate-900 tabular-nums">
            {formatVnd(isPaid ? p.finalFee : p.remainingAmount)}
          </span>
          {!isPaid && p.depositStatus === 'PAID' && Number(p.depositAmount) > 0 && (
            <span className="block text-[10px] font-medium text-emerald-700">đã trừ {formatVnd(p.depositAmount)} cọc</span>
          )}
        </div>
      </div>

      {/* Thu tiền / trạng thái đã thu */}
      {isPaid ? (
        <div className="min-h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 w-full">
          <CheckCircle2 size={14} className="text-emerald-600" />
          <span>Đã thanh toán · {paymentMethodLabel(p.paymentMethod)}</span>
        </div>
      ) : !isAbsent ? (
        <button
          type="button"
          onClick={() => onSettle(p)}
          disabled={pending}
          className="min-h-11 w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-2xs transition active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer"
        >
          Thu tiền {formatVnd(p.remainingAmount)}
          {p.paymentMethod && (
            <span className="text-slate-300 font-normal"> · {paymentMethodLabel(p.paymentMethod)}</span>
          )}
        </button>
      ) : null}
    </article>
  )
}
