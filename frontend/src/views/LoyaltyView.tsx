import React, { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { LoyaltyReward, AttendanceRecord } from '../types'
import { useAuthStore } from '../store/useAuthStore'
import { BottomSheet } from '../components/BottomSheet'
import { RewardMark } from '../components/RewardMark'
import { formatVnTime, getVnParts, vnDateKey } from '../lib/dateUtils'
import {
  Gift,
  ChevronLeft,
  ChevronRight,
  Lock,
  Check,
  MapPin,
  Calendar as CalendarIcon,
} from 'lucide-react'

/** Ngày 1 của tháng hiện tại theo giờ Việt Nam */
const vnMonthStart = () => {
  const p = getVnParts(new Date())
  return new Date(p.year, p.month - 1, 1)
}

const monthNamesVi = [
  'Tháng Một',
  'Tháng Hai',
  'Tháng Ba',
  'Tháng Tư',
  'Tháng Năm',
  'Tháng Sáu',
  'Tháng Bảy',
  'Tháng Tám',
  'Tháng Chín',
  'Tháng Mười',
  'Tháng Mười Một',
  'Tháng Mười Hai',
]

export const LoyaltyView: React.FC = () => {
  const { user, setAuth, token } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<'REWARDS' | 'CALENDAR'>('REWARDS')
  const [currentDate, setCurrentDate] = useState(vnMonthStart)

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'READY' | 'CLAIMED' | 'LOCKED'>('ALL')

  const [unboxingMilestone, setUnboxingMilestone] = useState<{
    target: number
    gift: string
    desc: string
    type: string
    tier?: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND'
    isClaimed: boolean
    note?: string
  } | null>(null)

  const [selectedDay, setSelectedDay] = useState<{ label: string; records: AttendanceRecord[] } | null>(null)

  const { data: profile } = useQuery({
    queryKey: ['my-profile'],
    queryFn: async () => {
      const res = await api.get('/auth/me')
      if (res.data && token) {
        setAuth(res.data, token)
      }
      return res.data
    },
    enabled: !!user && !!token,
    staleTime: 30_000,
  })

  const { data: rewards } = useQuery<LoyaltyReward[]>({
    queryKey: ['loyalty-rewards'],
    queryFn: async () => {
      const res = await api.get('/loyalty/my-rewards')
      return res.data
    },
    enabled: !!user,
    staleTime: 30_000,
  })

  const { data: history } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance-history'],
    queryFn: async () => {
      const res = await api.get('/loyalty/attendance-history')
      return res.data
    },
    enabled: !!user,
    staleTime: 30_000,
  })

  const attended = profile?.sessionsAttended ?? user?.sessionsAttended ?? 0

  const milestones: ReadonlyArray<{
    target: number
    gift: string
    desc: string
    type: string
    tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND'
    tag: string
    isGrand?: boolean
  }> = [
    { target: 5, gift: '1 chai Revive', desc: 'Nhận tại sân.', type: 'REVIVE', tier: 'BRONZE', tag: 'Bù khoáng' },
    { target: 10, gift: 'Giảm 15% tiền slot', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_15', tier: 'BRONZE', tag: 'Ưu đãi 15%' },
    { target: 20, gift: '1 quấn cán', desc: 'Nhận tại sân.', type: 'GRIP_1', tier: 'SILVER', tag: 'Phụ kiện' },
    { target: 25, gift: '2 quấn cán', desc: 'Nhận tại sân.', type: 'GRIP_2', tier: 'SILVER', tag: 'Phụ kiện' },
    { target: 30, gift: 'Giảm 20% giá sân', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_20', tier: 'SILVER', tag: 'Trợ giá 20%' },
    { target: 35, gift: 'Giảm 25% giá sân', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_25', tier: 'GOLD', tag: 'Trợ giá 25%' },
    { target: 40, gift: 'Giảm 30% giá sân', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_30', tier: 'GOLD', tag: 'Trợ giá 30%' },
    { target: 45, gift: '2 chai Revive', desc: 'Nhận tại sân.', type: 'REVIVE_2', tier: 'GOLD', tag: 'Combo 2 chai' },
    { target: 50, gift: '3 quấn cán', desc: 'Nhận tại sân.', type: 'GRIP_3', tier: 'GOLD', tag: 'Set 3 quấn' },
    { target: 55, gift: '3 chai Revive', desc: 'Nhận tại sân.', type: 'REVIVE_3', tier: 'DIAMOND', tag: 'Combo 3 chai' },
    { target: 60, gift: 'Giảm 30% tiền slot', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_30', tier: 'DIAMOND', tag: 'Trợ giá 30%' },
    { target: 65, gift: 'Giảm 35% tiền slot', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_35', tier: 'DIAMOND', tag: 'Trợ giá 35%' },
    { target: 70, gift: '3 chai Revive', desc: 'Nhận tại sân.', type: 'REVIVE_3', tier: 'DIAMOND', tag: 'Tiếp sức' },
    { target: 80, gift: 'Giảm 38% tiền slot', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_38', tier: 'DIAMOND', tag: 'Siêu giảm 38%' },
    { target: 90, gift: 'Giảm 40% tiền slot', desc: 'Trừ vào ca hôm nay.', type: 'DISCOUNT_40', tier: 'LEGEND', tag: 'Đặc quyền 40%' },
    { target: 100, gift: '1 đôi vớ Yonex', desc: 'Nhận tại sân.', type: 'YONEX_SOCKS', tier: 'LEGEND', tag: 'Tri ân 100 ca', isGrand: true },
  ]

  const isVoucherType = (type: string) => type.startsWith('DISCOUNT')
  const nextMilestone = milestones.find((m) => m.target > attended) || milestones[milestones.length - 1]

  const unclaimedRewards = (rewards || []).filter((r) => !r.isClaimed)
  const unclaimedCount = unclaimedRewards.length

  const readyCount = milestones.filter((m) => {
    const isReached = !!user && attended >= m.target
    const isClaimed = !!rewards?.find((r) => r.milestoneSessions === m.target)?.isClaimed
    return isReached && !isClaimed
  }).length

  const claimedCount = milestones.filter((m) => {
    return !!rewards?.find((r) => r.milestoneSessions === m.target)?.isClaimed
  }).length

  const lockedCount = milestones.filter((m) => {
    return !user || attended < m.target
  }).length

  const filteredMilestones = milestones.filter((m) => {
    const isReached = !!user && attended >= m.target
    const isClaimed = !!rewards?.find((r) => r.milestoneSessions === m.target)?.isClaimed

    if (filterStatus === 'READY') return isReached && !isClaimed
    if (filterStatus === 'CLAIMED') return isClaimed
    if (filterStatus === 'LOCKED') return !isReached
    return true
  })

  const handleOpenUnboxing = async (m: (typeof milestones)[number], isClaimed: boolean) => {
    const base = {
      target: m.target,
      gift: m.gift,
      desc: m.desc,
      type: m.type,
      tier: m.tier,
      isClaimed,
      note: '',
    }
    setUnboxingMilestone(base)
    if (isClaimed || !isVoucherType(m.type)) return

    const reward = rewards?.find((r) => r.milestoneSessions === m.target)
    if (!reward) {
      setUnboxingMilestone({ ...base, note: 'Chưa có quà này trên tài khoản.' })
      return
    }
    try {
      const res = await api.post(`/loyalty/${reward.id}/open`)
      const applied = !!res.data?.applied || !!res.data?.reward?.isClaimed
      setUnboxingMilestone({
        ...base,
        isClaimed: applied ? true : isClaimed,
        note: res.data?.message || '',
      })
      if (res.data?.applied) {
        queryClient.invalidateQueries({ queryKey: ['loyalty-rewards'] })
      }
    } catch (err: any) {
      setUnboxingMilestone({
        ...base,
        note: err?.response?.data?.message || 'Không trừ được voucher.',
      })
    }
  }

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const firstDayIndex = new Date(year, month, 1).getDay()
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate()

  const attendanceMap = new Map<string, AttendanceRecord[]>()
  ;(history || []).forEach((h) => {
    const key = vnDateKey(h.checkinAt)
    if (!key) return
    attendanceMap.set(key, [...(attendanceMap.get(key) || []), h])
  })

  const monthKeyPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`
  const todayKey = vnDateKey(new Date())
  const thisMonthAttendedCount = (history || []).filter((h) => vnDateKey(h.checkinAt).startsWith(monthKeyPrefix)).length

  return (
    <div className="saas-card rounded-3xl p-5 sm:p-8 space-y-6 border border-slate-300 shadow-xl shadow-slate-900/[0.04] bg-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Đổi thưởng</h1>
        </div>

        <div
          role="tablist"
          aria-label="Loại hiển thị"
          className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold w-full sm:w-auto sm:min-w-[260px] shrink-0"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'REWARDS'}
            onClick={() => setActiveTab('REWARDS')}
            className={`min-h-9 py-2 px-3.5 rounded-lg transition cursor-pointer whitespace-nowrap text-center flex items-center justify-center gap-1.5 ${
              activeTab === 'REWARDS'
                ? 'bg-white text-slate-950 shadow-xs border border-slate-200/80 font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Gift size={14} />
            <span>Quà tặng</span>
            {unclaimedCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'CALENDAR'}
            onClick={() => setActiveTab('CALENDAR')}
            className={`min-h-9 py-2 px-3.5 rounded-lg transition cursor-pointer whitespace-nowrap text-center flex items-center justify-center gap-1.5 ${
              activeTab === 'CALENDAR'
                ? 'bg-white text-slate-950 shadow-xs border border-slate-200/80 font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <CalendarIcon size={14} />
            <span>Lịch ra sân</span>
          </button>
        </div>
      </div>

      {user && unclaimedCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 sm:p-4">
          <span className="truncate text-xs font-semibold text-amber-950">
            {unclaimedCount} quà chưa nhận
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('REWARDS')}
            className="min-h-8 shrink-0 cursor-pointer rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Xem quà
          </button>
        </div>
      )}

      {user ? (
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-900 block truncate">
                {user.fullName}
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {attended}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  ca ra sân tích lũy
                </span>
              </div>
          </div>

          <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 sm:min-w-[220px]">
            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
              <span className="font-semibold text-slate-900">Mốc {nextMilestone.target} buổi</span>
              <span className="text-[11px] text-slate-500 font-medium">
                (còn {Math.max(0, nextMilestone.target - attended)} ca)
              </span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-1.5 border border-slate-200/80">
              <div
                className="bg-slate-900 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (attended / nextMilestone.target) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-600 font-medium">
            Đăng nhập để xem số ca và quà.
          </span>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="min-h-9 px-4 py-1.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition shrink-0 cursor-pointer"
          >
            Đăng nhập
          </button>
        </div>
      )}

      {activeTab === 'REWARDS' && (
        <div className="space-y-4 pt-1">
          <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-950">Quà theo mốc</span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                {milestones.length} mốc
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs sm:pb-0">
              <button
                type="button"
                onClick={() => setFilterStatus('ALL')}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold transition ${
                  filterStatus === 'ALL'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>Tất cả</span>
                <span className="tabular-nums text-[10px] opacity-70">{milestones.length}</span>
              </button>

              {readyCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterStatus('READY')}
                  className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 font-semibold transition ${
                    filterStatus === 'READY'
                      ? 'bg-rose-700 text-white'
                      : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  Chưa nhận {readyCount}
                </button>
              )}

              <button
                type="button"
                onClick={() => setFilterStatus('CLAIMED')}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold transition ${
                  filterStatus === 'CLAIMED'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Đã nhận</span>
                <span className="tabular-nums text-[10px] opacity-70">{claimedCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('LOCKED')}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold transition ${
                  filterStatus === 'LOCKED'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Lock size={11} />
                <span>Chưa mở</span>
                <span className="tabular-nums text-[10px] opacity-70">{lockedCount}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredMilestones.map((m) => {
              const isReached = !!user && attended >= m.target
              const rewardRecord = rewards?.find((r) => r.milestoneSessions === m.target)
              const isClaimed = !!rewardRecord?.isClaimed

              return (
                <div
                  key={m.target}
                  onClick={() => {
                    if (isReached) handleOpenUnboxing(m, isClaimed)
                  }}
                  className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                    isClaimed
                      ? 'border-emerald-300 bg-emerald-50'
                      : 'border-slate-200 bg-white'
                  } ${
                    isReached
                      ? isClaimed
                        ? 'cursor-pointer hover:border-emerald-400'
                        : 'cursor-pointer hover:border-slate-300'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tabular-nums text-slate-500">Mốc {m.target}</span>
                    {isClaimed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-emerald-950 shadow-sm shadow-emerald-400/70 ring-2 ring-emerald-300">
                        <Check size={11} strokeWidth={3} /> Đã nhận
                      </span>
                    ) : isReached ? (
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        Chưa nhận
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-slate-500">
                        <Lock size={11} /> Còn {m.target - attended}
                      </span>
                    )}
                  </div>

                  <RewardMark type={m.type} isReached={isReached} isClaimed={isClaimed} sealed className="mt-3" />
                  {isReached ? (
                    <p className="mt-3 text-sm font-semibold text-slate-900">{isClaimed ? 'Xem quà' : 'Mở hộp'}</p>
                  ) : null}

                  {!isReached && (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-medium tabular-nums text-slate-500">
                        <span>
                          {attended}/{m.target} ca
                        </span>
                        <span>{Math.round(Math.min(100, (attended / m.target) * 100))}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-slate-800"
                          style={{ width: `${Math.min(100, (attended / m.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {filteredMilestones.length === 0 && (
            <div className="py-12 px-4 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center">
              <Gift size={28} className="mx-auto text-slate-300 mb-2" />
              <p className="text-xs font-semibold text-slate-600">Không có mốc đổi thưởng nào trong mục này</p>
              <button
                type="button"
                onClick={() => setFilterStatus('ALL')}
                className="mt-3 text-xs font-bold text-amber-600 hover:text-amber-700 underline cursor-pointer"
              >
                Xem tất cả 16 mốc
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'CALENDAR' && (
        <div className="space-y-4 pt-1 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-950 flex items-center gap-2">
                <span>Lịch ra sân {monthNamesVi[month]} {year}</span>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                  {thisMonthAttendedCount} buổi ra sân
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto bg-slate-50 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-white transition cursor-pointer"
                title="Tháng trước"
                aria-label="Tháng trước"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentDate(vnMonthStart())}
                className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-white rounded-lg transition cursor-pointer"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-white transition cursor-pointer"
                title="Tháng sau"
                aria-label="Tháng sau"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-center">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => (
                <div
                  key={d}
                  className={`py-2 text-[11px] font-bold uppercase tracking-wider ${
                    i === 6 ? 'text-rose-600 bg-rose-50/30' : 'text-slate-600'
                  }`}
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 bg-slate-100">
              {Array.from({ length: (firstDayIndex + 6) % 7 }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-[58px] sm:min-h-[72px] bg-slate-50/40" />
              ))}

              {Array.from({ length: totalDaysInMonth }).map((_, idx) => {
                const dayNum = idx + 1
                const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                const dayRecords = attendanceMap.get(dateKey) || []
                const isAttended = dayRecords.length > 0
                const isToday = dateKey === todayKey
                const dayLabel = `${String(dayNum).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}/${year}`

                if (isAttended) {
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => setSelectedDay({ label: dayLabel, records: dayRecords })}
                      aria-label={`Ngày ${dayLabel}: đã ra sân ${dayRecords.length} ca`}
                      className="min-h-[58px] sm:min-h-[72px] p-2 flex flex-col justify-between text-left transition-all relative bg-emerald-50/40 hover:bg-emerald-100/60 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`text-xs font-semibold tabular-nums leading-none ${
                            isToday
                              ? 'w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold shadow-2xs'
                              : 'text-emerald-950 font-bold'
                          }`}
                        >
                          {dayNum}
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 sm:hidden" />
                      </div>

                      <div className="mt-1">
                        <div className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-[10px] font-semibold truncate max-w-full">
                          <Check size={10} strokeWidth={3} className="shrink-0" />
                          <span className="truncate">{dayRecords[0]?.venueName || 'Đã ra sân'}</span>
                        </div>
                        <div className="sm:hidden flex items-center gap-1 text-[9px] font-bold text-emerald-700">
                          <Check size={9} strokeWidth={3} />
                          <span>{dayRecords.length} ca</span>
                        </div>
                      </div>
                    </button>
                  )
                }

                return (
                  <div
                    key={dateKey}
                    className="min-h-[58px] sm:min-h-[72px] p-2 flex flex-col justify-between text-left transition-all relative bg-white hover:bg-slate-50/60"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-semibold tabular-nums leading-none ${
                          isToday
                            ? 'w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold shadow-2xs'
                            : 'text-slate-700'
                        }`}
                      >
                        {dayNum}
                      </span>
                    </div>
                    <div className="h-4" />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <BottomSheet
        open={!!unboxingMilestone}
        onClose={() => setUnboxingMilestone(null)}
        title={unboxingMilestone ? `Mốc ${unboxingMilestone.target} buổi` : ''}
        bodyClassName="relative space-y-4 text-center overflow-hidden"
      >
        {unboxingMilestone && (
          <>
            <div className="flex flex-col items-center gap-4 py-2 text-center">
                <RewardMark
                  type={unboxingMilestone.type}
                  isReached
                  isClaimed={unboxingMilestone.isClaimed}
                  className="w-full"
                />
                <div>
                  <h3 className="text-lg font-bold text-slate-950">{unboxingMilestone.gift}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{unboxingMilestone.desc}</p>
                </div>
                <p className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  {isVoucherType(unboxingMilestone.type)
                    ? unboxingMilestone.note || 'Voucher trừ vào ca hôm nay.'
                    : 'Nhận tại sân. Host tích khi đã trao.'}
                </p>
                <button
                  type="button"
                  onClick={() => setUnboxingMilestone(null)}
                  className="min-h-11 w-full cursor-pointer rounded-xl bg-slate-950 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Đóng
                </button>
            </div>
          </>
        )}
      </BottomSheet>

      <BottomSheet
        open={!!selectedDay}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? `Ngày ${selectedDay.label}` : ''}
        bodyClassName="space-y-3 font-sans"
      >
        <p className="text-xs text-slate-500 font-medium">
          Danh sách ca bạn đã tham gia và điểm danh trong ngày này:
        </p>
        <div className="space-y-2">
          {selectedDay?.records.map((r, i) => (
            <div
              key={`${r.sessionId}-${i}`}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 transition flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0 space-y-1">
                <p className="font-bold text-sm text-slate-950 leading-snug truncate">{r.sessionTitle || 'Ca đánh CLB'}</p>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium flex-wrap">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin size={12} className="shrink-0 text-slate-400" />
                    <span>{r.venueName || 'Tại sân đấu'}</span>
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <Check size={11} strokeWidth={3} className="shrink-0" />
                    <span>Check-in: {formatVnTime(r.checkinAt)}</span>
                  </span>
                </div>
              </div>
              {r.sessionId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDay(null)
                    navigate(`/sessions/${r.sessionId}`)
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-900 hover:text-white transition shadow-2xs"
                >
                  Xem ca
                </button>
              )}
            </div>
          ))}
        </div>
      </BottomSheet>
    </div>
  )
}
