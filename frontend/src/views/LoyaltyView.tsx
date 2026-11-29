import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { LoyaltyReward, AttendanceRecord } from '../types'
import { useAuthStore } from '../store/useAuthStore'
import { DuckMascot } from '../components/DuckMascot'
import { GiftGraphic } from '../components/GiftGraphic'
import { BottomSheet } from '../components/BottomSheet'
import { formatVnTime, getVnParts, vnDateKey } from '../lib/dateUtils'
import {
  Gift,
  ChevronLeft,
  ChevronRight,
  Lock,
  Check,
  MapPin,
  Award,
  Calendar as CalendarIcon,
  Sparkles,
  Crown,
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

  const [activeTab, setActiveTab] = useState<'REWARDS' | 'CALENDAR'>('REWARDS')
  const [currentDate, setCurrentDate] = useState(vnMonthStart)

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'READY' | 'CLAIMED' | 'LOCKED'>('ALL')

  // Trạng thái Popup nổ quà 3D
  const [unboxingMilestone, setUnboxingMilestone] = useState<{
    target: number
    gift: string
    desc: string
    type: string
    tier?: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND'
    isClaimed: boolean
  } | null>(null)

  const [isRevealed, setIsRevealed] = useState(false)

  // Chi tiết ngày trên lịch
  const [selectedDay, setSelectedDay] = useState<{ label: string; records: AttendanceRecord[] } | null>(null)

  // Đồng bộ profile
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

  // Danh sách quà
  const { data: rewards } = useQuery<LoyaltyReward[]>({
    queryKey: ['loyalty-rewards'],
    queryFn: async () => {
      const res = await api.get('/loyalty/my-rewards')
      return res.data
    },
    enabled: !!user,
    staleTime: 30_000,
  })

  // Lịch sử điểm danh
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

  const TIER_CONFIG = {
    BRONZE: {
      name: 'Khởi Đầu',
      badge: 'bg-cyan-50 text-cyan-800 border-cyan-200/80',
      dot: 'bg-cyan-500',
    },
    SILVER: {
      name: 'Tinh Anh',
      badge: 'bg-teal-50 text-teal-800 border-teal-200/80',
      dot: 'bg-teal-500',
    },
    GOLD: {
      name: 'Hoàng Kim',
      badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dot: 'bg-amber-500',
    },
    DIAMOND: {
      name: 'Kim Cương',
      badge: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
      dot: 'bg-indigo-500',
    },
    LEGEND: {
      name: 'Huyền Thoại',
      badge: 'bg-rose-50 text-rose-800 border-rose-200/80',
      dot: 'bg-rose-500',
    },
  } as const

  const milestones: ReadonlyArray<{
    target: number
    gift: string
    desc: string
    type: string
    tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND'
    tag: string
    isGrand?: boolean
  }> = [
    { target: 5, gift: '1 Chai nước tăng lực Revive', desc: 'Bù khoáng & năng lượng tức thì sau set đấu kịch tính', type: 'REVIVE', tier: 'BRONZE', tag: 'Bù khoáng' },
    { target: 10, gift: 'Voucher giảm 15% tiền slot', desc: 'Trừ trực tiếp vào hóa đơn ca đánh tiếp theo của CLB', type: 'DISCOUNT_15', tier: 'BRONZE', tag: 'Ưu đãi 15%' },
    { target: 20, gift: '1 Quấn cán vợt cao cấp', desc: 'Quấn cán vợt cầu lông êm ái, bám tay chống trơn trượt', type: 'GRIP_1', tier: 'SILVER', tag: 'Phụ kiện' },
    { target: 25, gift: '2 Quấn cán cao su', desc: 'Bộ 2 quấn cán cao su đàn hồi tốt, độ bám siêu dính', type: 'GRIP_2', tier: 'SILVER', tag: 'Phụ kiện' },
    { target: 30, gift: 'Voucher giảm 20% giá sân', desc: 'Ưu đãi trừ 20% chi phí vào ca đánh kế tiếp', type: 'DISCOUNT_20', tier: 'SILVER', tag: 'Trợ giá 20%' },
    { target: 35, gift: 'Voucher giảm 25% giá sân', desc: 'Ưu đãi trừ 25% chi phí cho tay vợt tích cực', type: 'DISCOUNT_25', tier: 'GOLD', tag: 'Trợ giá 25%' },
    { target: 40, gift: 'Voucher giảm 30% giá sân', desc: 'Mức trợ giá 30% cực sâu cho thành viên nòng cốt', type: 'DISCOUNT_30', tier: 'GOLD', tag: 'Trợ giá 30%' },
    { target: 45, gift: '2 Chai nước Revive ướp lạnh', desc: 'Combo 2 chai bù nước điện giải sảng khoái mát lạnh', type: 'REVIVE_2', tier: 'GOLD', tag: 'Combo 2 chai' },
    { target: 50, gift: '3 Quấn cán cao su cao cấp', desc: 'Bộ 3 quấn cán cao su chuyên dụng thi đấu cầu lông', type: 'GRIP_3', tier: 'GOLD', tag: 'Set 3 quấn' },
    { target: 55, gift: '3 Chai nước tăng lực Revive', desc: 'Combo 3 chai Revive tiếp sức thi đấu bùng nổ cùng đồng đội', type: 'REVIVE_3', tier: 'DIAMOND', tag: 'Combo 3 chai' },
    { target: 60, gift: 'Voucher giảm 30% giá slot', desc: 'Trợ giá 30% slot vào sân cho hội viên kỳ cựu', type: 'DISCOUNT_30', tier: 'DIAMOND', tag: 'Trợ giá 30%' },
    { target: 65, gift: 'Voucher giảm 35% giá slot', desc: 'Mức trợ giá 35% tri ân sâu sắc thành viên gắn bó', type: 'DISCOUNT_35', tier: 'DIAMOND', tag: 'Trợ giá 35%' },
    { target: 70, gift: '3 Chai nước tăng lực Revive', desc: 'Bổ sung thể lực tối đa cho những trận cầu rực lửa', type: 'REVIVE_3', tier: 'DIAMOND', tag: 'Tiếp sức' },
    { target: 80, gift: 'Voucher giảm 38% giá slot', desc: 'Ưu đãi giảm 38% chi phí ca đánh tại CLB', type: 'DISCOUNT_38', tier: 'DIAMOND', tag: 'Siêu giảm 38%' },
    { target: 90, gift: 'Voucher giảm 40% giá slot', desc: 'Trợ giá khủng 40% cho tay vợt tâm huyết của làng', type: 'DISCOUNT_40', tier: 'LEGEND', tag: 'Đặc quyền 40%' },
    { target: 100, gift: '1 Đôi vớ Yonex chính hãng', desc: 'Vớ thể thao Yonex dày dặn, thấm hút mồ hôi, êm chân chuẩn thi đấu', type: 'YONEX_SOCKS', tier: 'LEGEND', tag: 'Tri ân 100 ca', isGrand: true },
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

  const handleOpenUnboxing = (m: (typeof milestones)[number], isClaimed: boolean) => {
    setUnboxingMilestone({
      target: m.target,
      gift: m.gift,
      desc: m.desc,
      type: m.type,
      tier: m.tier,
      isClaimed,
    })
    setIsRevealed(isClaimed)
  }

  // Lịch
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
      {/* Header gọn gàng */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">
            CLB CẦU LÔNG LÀNG ĐỊA NGỤC
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mt-0.5">
            Đổi thưởng
          </h1>
        </div>

        {/* Tab 50/50 */}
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
                ? 'bg-white text-slate-950 shadow-xs border border-slate-200/80 font-black'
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
                ? 'bg-white text-slate-950 shadow-xs border border-slate-200/80 font-black'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <CalendarIcon size={14} />
            <span>Lịch ra sân</span>
          </button>
        </div>
      </div>

      {/* Action Banner khi có quà chờ mở */}
      {user && unclaimedCount > 0 && (
        <div className="flex items-center justify-between p-3.5 sm:p-4 bg-amber-50/90 border border-amber-200/90 rounded-2xl gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <span className="text-xs font-black text-amber-950 truncate">
              Bạn có {unclaimedCount} hộp quà đã mở khóa!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('REWARDS')}
            className="min-h-8.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1 bg-amber-900 text-white hover:bg-amber-950 shadow-2xs"
          >
            <span>Mở ngay</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-800 text-amber-100 font-black">
              {unclaimedCount}
            </span>
          </button>
        </div>
      )}

      {/* User Progress Profile Card (Linear Style) */}
      {user ? (
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <DuckMascot
              src={profile?.avatarUrl || user.avatarUrl || '/duck-mascot.png'}
              size={46}
              rounded="xl"
              className="border border-slate-200 shrink-0"
            />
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
            Đăng nhập để theo dõi số ca và nhận quà chuyên cần.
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

      {/* TAB 1: BỘ SƯU TẬP HỘP QUÀ TRỰC QUAN (21st.dev Bento Grid) */}
      {activeTab === 'REWARDS' && (
        <div className="space-y-4 pt-1">
          {/* Header & Quick Bento Stats */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base text-slate-950 flex items-center gap-1.5">
                  <Sparkles size={16} className="text-amber-500" />
                  <span>Bộ sưu tập đổi thưởng</span>
                </span>
                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200/80">
                  {milestones.length} mốc
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Tham gia các ca đánh để tích lũy buổi và mở khóa rương phần thưởng độc quyền
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
              <button
                type="button"
                onClick={() => setFilterStatus('ALL')}
                className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  filterStatus === 'ALL'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>Tất cả</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    filterStatus === 'ALL' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {milestones.length}
                </span>
              </button>

              {readyCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterStatus('READY')}
                  className={`px-3 py-1.5 rounded-xl font-black transition flex items-center gap-1.5 shrink-0 cursor-pointer animate-pulse ${
                    filterStatus === 'READY'
                      ? 'bg-rose-600 text-white shadow-sm shadow-rose-600/30 ring-2 ring-rose-400'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                  }`}
                >
                  <Sparkles size={12} />
                  <span>Sẵn sàng</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-extrabold">
                    {readyCount}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setFilterStatus('CLAIMED')}
                className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  filterStatus === 'CLAIMED'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Đã nhận</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    filterStatus === 'CLAIMED' ? 'bg-emerald-800 text-emerald-200' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {claimedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('LOCKED')}
                className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  filterStatus === 'LOCKED'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Lock size={11} />
                <span>Chưa mở</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    filterStatus === 'LOCKED' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {lockedCount}
                </span>
              </button>
            </div>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-4.5">
            {filteredMilestones.map((m) => {
              const isReached = !!user && attended >= m.target
              const rewardRecord = rewards?.find((r) => r.milestoneSessions === m.target)
              const isClaimed = !!rewardRecord?.isClaimed
              const tierConfig = TIER_CONFIG[m.tier]

              return (
                <div
                  key={m.target}
                  onClick={() => {
                    if (isReached) {
                      handleOpenUnboxing(m, isClaimed)
                    }
                  }}
                  className={`p-4 rounded-3xl border transition-all duration-300 flex flex-col justify-between text-left relative group overflow-hidden ${
                    m.isGrand
                      ? isReached && !isClaimed
                        ? 'bg-gradient-to-b from-amber-100/80 via-white to-rose-50/60 border-2 border-amber-400 ring-4 ring-amber-300/40 shadow-xl shadow-amber-500/20 hover:scale-[1.02] cursor-pointer'
                        : 'bg-gradient-to-b from-amber-50/50 via-white to-slate-50/60 border border-amber-300/90 shadow-sm hover:shadow-lg hover:border-amber-400'
                      : isReached && !isClaimed
                      ? 'bg-gradient-to-b from-amber-50/60 via-white to-rose-50/30 border-2 border-amber-400 ring-4 ring-amber-300/30 shadow-lg shadow-amber-500/15 hover:scale-[1.02] cursor-pointer'
                      : isReached && isClaimed
                      ? 'bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-md cursor-pointer'
                      : 'bg-white/80 border-slate-200/80 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  {/* Ambient spotlight for Bento Card */}
                  <div className="absolute -top-12 -right-12 w-28 h-28 bg-gradient-to-br from-amber-400/10 via-rose-500/5 to-transparent rounded-full blur-xl pointer-events-none group-hover:scale-150 transition-all duration-500" />

                  {/* Grand Trophy Ribbon for Mốc 100 */}
                  {m.isGrand && (
                    <div className="absolute top-0 right-0 bg-gradient-to-l from-amber-500 to-rose-500 text-white font-black text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-bl-xl shadow-xs flex items-center gap-1">
                      <Crown size={10} />
                      <span>Mốc 100 ca</span>
                    </div>
                  )}

                  {/* Card Top: Tier Tag + Status Badge */}
                  <div className="w-full flex items-center justify-between gap-1.5 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border ${tierConfig.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${tierConfig.dot}`} />
                        <span>Mốc {m.target}</span>
                        <span className="opacity-60">• {tierConfig.name}</span>
                      </span>
                    </div>

                    {isClaimed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80 shrink-0">
                        <Check size={11} strokeWidth={3} /> Đã nhận
                      </span>
                    ) : isReached ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 animate-pulse shrink-0">
                        <Sparkles size={11} /> Mở ngay
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
                        <Lock size={9} /> Còn {m.target - attended} ca
                      </span>
                    )}
                  </div>

                  {/* Centerpiece Loot Box Pedestal */}
                  <div className="my-2.5 py-3 w-full flex items-center justify-center relative rounded-2xl bg-gradient-to-b from-slate-100/80 via-slate-50/40 to-slate-100/60 border border-slate-100 group-hover:border-slate-200 transition-all overflow-hidden">
                    <GiftGraphic
                      type={m.type}
                      target={m.target}
                      tier={m.tier}
                      isReached={isReached}
                      isClaimed={isClaimed}
                      size="md"
                    />
                  </div>

                  {/* Detail Info */}
                  <div className="w-full flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                        {m.tag}
                      </div>
                      <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-amber-950 transition">
                        {isClaimed ? m.gift : `Phần thưởng mốc ${m.target}`}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium line-clamp-2 mt-1 leading-relaxed min-h-[32px]">
                        {isClaimed
                          ? m.desc
                          : isReached
                          ? 'Chạm để mở và nhận phần thưởng'
                          : `Tích lũy đủ ${m.target} ca để mở khóa phần quà này`}
                      </p>
                    </div>

                    {/* Footer CTA / Micro Progress */}
                    <div className="w-full mt-3 pt-2.5 border-t border-slate-100">
                      {isClaimed ? (
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                          <span>Trạng thái</span>
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                            Đã hoàn thành
                          </span>
                        </div>
                      ) : isReached ? (
                        <button
                          type="button"
                          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 via-rose-600 to-amber-500 hover:brightness-110 active:scale-95 text-white font-black text-xs shadow-md shadow-rose-600/20 flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Sparkles size={13} />
                          <span>Mở rương quà</span>
                        </button>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                            <span>Tiến độ: {attended}/{m.target} ca</span>
                            <span className="font-bold text-slate-700">
                              {Math.round(Math.min(100, (attended / m.target) * 100))}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                            <div
                              className="h-full rounded-full bg-slate-800 transition-all duration-500"
                              style={{ width: `${Math.min(100, (attended / m.target) * 100)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Empty Filter State */}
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

      {/* TAB 2: LỊCH RA SÂN (Linear Dot-Matrix Calendar) */}
      {activeTab === 'CALENDAR' && (
        <div className="space-y-4 pt-1 font-sans">
          {/* Calendar Toolbar */}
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

          {/* Linear Calendar Card Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            {/* Weekday Header */}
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

            {/* Grid 7 Cột với viền Hairline */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 bg-slate-100">
              {/* Ngày trống trước ngày 1 (Thứ Hai làm ngày đầu tuần: (firstDayIndex + 6) % 7) */}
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

      {/* POPUP NỔ RƯƠNG 3D VÀ HÉ LỘ PHẦN THƯỞNG */}
      <BottomSheet
        open={!!unboxingMilestone}
        onClose={() => setUnboxingMilestone(null)}
        title={unboxingMilestone ? `Mốc ${unboxingMilestone.target} buổi` : ''}
        bodyClassName="relative space-y-4 text-center overflow-hidden"
      >
        {unboxingMilestone && (
          <>
            {!isRevealed ? (
              /* Trạng thái 1: Hộp quà 3D kích thích mở */
              <div className="py-6 flex flex-col items-center justify-center space-y-6 relative overflow-hidden">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-950 font-black text-xs uppercase tracking-wider">
                  <Gift size={14} className="text-amber-600" />
                  <span>Hộp Quà Mốc {unboxingMilestone.target} Buổi</span>
                </div>

                {/* Hộp quà 3D nẩy bay lượn */}
                <div
                  onClick={() => setIsRevealed(true)}
                  className="group cursor-pointer flex flex-col items-center justify-center select-none"
                >
                  <div className="relative transition-all duration-300 transform group-hover:scale-110 group-active:scale-95 animate-bounce">
                    <GiftGraphic
                      type={unboxingMilestone.type}
                      target={unboxingMilestone.target}
                      tier={unboxingMilestone.tier}
                      isReached={true}
                      isClaimed={false}
                      forceReveal={false}
                      size="xl"
                      className="shadow-2xl shadow-amber-500/30 ring-4 ring-amber-400/40"
                    />
                  </div>
                  <span className="text-[11px] font-black uppercase text-amber-600 mt-3 tracking-wider flex items-center gap-1.5">
                    <Sparkles size={13} />
                    <span>Chạm để nổ rương báu 3D</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsRevealed(true)}
                  className="w-full py-3.5 bg-gradient-to-r from-amber-500 via-rose-600 to-amber-500 hover:brightness-110 text-white font-black text-sm rounded-2xl shadow-lg shadow-rose-600/30 transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles size={16} />
                  <span>Mở rương báu ngay</span>
                </button>
              </div>
            ) : (
              /* Trạng thái 2: Nổ bung quà 3D hé lộ phần thưởng */
              <div className="py-3 flex flex-col items-center text-center space-y-4 animate-in zoom-in-75 duration-300">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-950 font-black text-xs uppercase tracking-wider">
                  <Award size={14} className="text-amber-600" />
                  <span>{unboxingMilestone.isClaimed ? 'ĐÃ NHẬN THƯỞNG' : 'CHÚC MỪNG MỞ QUÀ THÀNH CÔNG!'}</span>
                </div>

                {/* Đồ họa quà kích thước lớn 3D */}
                <div className="relative py-2">
                  <GiftGraphic
                    type={unboxingMilestone.type}
                    target={unboxingMilestone.target}
                    tier={unboxingMilestone.tier}
                    isReached={true}
                    isClaimed={true}
                    forceReveal={true}
                    size="xl"
                    className="shadow-2xl ring-4 ring-amber-400/30"
                  />
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                    {unboxingMilestone.gift}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-1 max-w-xs mx-auto leading-relaxed">
                    {unboxingMilestone.desc}
                  </p>
                </div>

                {/* Hướng dẫn nhận gọn gàng */}
                <div className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
                  {isVoucherType(unboxingMilestone.type) ? (
                    <p>⚡ Voucher giảm giá tự động trừ khi bạn đăng ký ca tiếp theo.</p>
                  ) : (
                    <p>🏸 Gặp Host tại sân để nhận quà vật lý tận tay.</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setUnboxingMilestone(null)}
                  className="w-full min-h-11 py-2.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Tuyệt vời, đóng
                </button>
              </div>
            )}
          </>
        )}
      </BottomSheet>

      {/* Modal chi tiết ngày trên lịch (Linear Sheet) */}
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
