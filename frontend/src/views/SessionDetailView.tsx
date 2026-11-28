import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { SessionItem, Participant, Match } from '../types'
import { useAuthStore } from '../store/useAuthStore'
import { DuckMascot } from '../components/DuckMascot'
import { BottomSheet } from '../components/BottomSheet'
import { PageLoader } from '../components/PageLoader'
import { useToast } from '../components/ToastProvider'
import { durationHours, formatSessionDateTime, formatVnTime, parseServerDateTime } from '../lib/dateUtils'
import { getEffectiveSessionStatus, isSessionClosed, SESSION_STATUS_LABEL } from '../lib/sessionStatus'
import { baseFee, formatMoney, hasTwoHourPrice, resolveRequiresDeposit, resolveViewerPricing } from '../lib/pricing'
import {
  MapPin,
  Users,
  Clock,
  ChevronRight,
  ShieldCheck,
  QrCode,
  CheckCircle2,
  AlertCircle,
  Shield,
  ArrowLeft,
  Check,
  Loader2,
  RefreshCw,
  HandCoins,
} from 'lucide-react'

const getErrorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.message || fallback

/** Hiển thị SĐT: Host thấy đủ; server đã che sẵn (có '*') thì giữ nguyên; thiếu SĐT thì ẩn. */
const formatParticipantPhone = (phone: string | undefined | null, viewerIsHost: boolean): string | null => {
  const value = (phone || '').trim()
  if (!value || value.toUpperCase() === 'N/A') return null
  if (viewerIsHost || value.includes('*')) return value
  if (value.length < 7) return '***'
  return `${value.slice(0, 4)}***${value.slice(-3)}`
}

const HOUR_MS = 60 * 60 * 1000

export const SessionDetailView: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const { showToast } = useToast()

  // State modals
  const [showMemberDepositModal, setShowMemberDepositModal] = useState(false)
  const [showJoinOptionModal, setShowJoinOptionModal] = useState(false)
  const [selectedDurationHours, setSelectedDurationHours] = useState<number | undefined>(undefined)
  const [selectedSlotWindow, setSelectedSlotWindow] = useState<string>('FULL')
  const [showCheckinModal, setShowCheckinModal] = useState(false)
  const [showPaymentQrModal, setShowPaymentQrModal] = useState<string | null>(null)
  const [showCashNoticeModal, setShowCashNoticeModal] = useState(false)
  const [depositQrData, setDepositQrData] = useState<{ qrUrl: string; participant: Participant } | null>(null)
  const [depositQrLoading, setDepositQrLoading] = useState(false)
  const [paymentPending, setPaymentPending] = useState<'VIETQR' | 'CASH' | null>(null)
  const [reconcilingId, setReconcilingId] = useState<number | null>(null)

  // Checkin states
  const [checkinTokenInput, setCheckinTokenInput] = useState('')
  const [checkinDurationHours, setCheckinDurationHours] = useState<number | undefined>(undefined)
  const [checkinError, setCheckinError] = useState('')
  const [checkinSuccess, setCheckinSuccess] = useState(false)
  const [checkinSubmitting, setCheckinSubmitting] = useState(false)
  const tokenHandledRef = useRef(false)

  const findMyParticipant = (s: SessionItem | undefined) =>
    s?.participants?.find((p) => (user?.id && p.userId === user.id) || (user?.phone && p.phone === user.phone))

  const {
    data: session,
    isLoading,
    isError,
    error: sessionError,
    refetch: refetchSession,
    isFetching: sessionFetching,
  } = useQuery<SessionItem>({
    queryKey: ['session', id],
    queryFn: async () => {
      const res = await api.get(`/sessions/${id}`)
      return res.data
    },
    // Tự tải lại mỗi 2.5s khi đang mở Modal quét VietQR cọc/thanh toán để tự động nhảy kết quả
    // Tự tải lại mỗi 15s khi đang chờ Host xác nhận cọc hoặc ca đang diễn ra (điểm danh / thu tiền thay đổi liên tục)
    refetchInterval: (query) => {
      if (showMemberDepositModal || !!showPaymentQrModal) {
        return 2500
      }
      const s = query.state.data
      if (!s) return false
      const status = getEffectiveSessionStatus(s)
      if (status === 'COMPLETED' || status === 'CANCELLED') return false
      const me = findMyParticipant(s)
      const pendingDeposit =
        !!me && Number(me.depositAmount) > 0 && (me.depositStatus === 'PENDING' || me.depositStatus === 'NONE')
      return pendingDeposit || status === 'ACTIVE' ? 15000 : false
    },
  })

  const { data: matches } = useQuery<Match[]>({
    queryKey: ['matches', id],
    queryFn: async () => {
      const res = await api.get(`/matches/session/${id}`)
      return res.data
    },
    enabled: !!id,
    refetchInterval: false,
  })

  // Calculate sets, wins, losses per player for the session
  const playerStatsMap = useMemo(() => {
    const stats: Record<string, { totalSets: number; wins: number; losses: number }> = {}

    if (!session?.participants) return stats

    session.participants.forEach((p) => {
      const uid = String(p.userId || p.id)
      stats[uid] = { totalSets: 0, wins: 0, losses: 0 }
    })

    if (!matches) return stats

    matches.forEach((m) => {
      const pA1 = String(m.teamAPlayer1Id)
      const pA2 = m.teamAPlayer2Id ? String(m.teamAPlayer2Id) : null
      const pB1 = String(m.teamBPlayer1Id)
      const pB2 = m.teamBPlayer2Id ? String(m.teamBPlayer2Id) : null

      const teamAWon = m.winningTeam === 'A'

      const recordPlayer = (id: string, isWinner: boolean) => {
        if (!stats[id]) {
          stats[id] = { totalSets: 0, wins: 0, losses: 0 }
        }
        stats[id].totalSets += 1
        if (isWinner) {
          stats[id].wins += 1
        } else {
          stats[id].losses += 1
        }
      }

      recordPlayer(pA1, teamAWon)
      if (pA2) recordPlayer(pA2, teamAWon)
      recordPlayer(pB1, !teamAWon)
      if (pB2) recordPlayer(pB2, !teamAWon)
    })

    return stats
  }, [session?.participants, matches])

  // Compute MVP player with highest win count in the session (min 1 win)
  const sessionMvp = useMemo<{
    name: string
    avatarUrl?: string
    wins: number
    losses: number
    totalSets: number
  } | null>(() => {
    if (!matches || matches.length === 0 || !session?.participants) return null

    let bestPlayer: {
      name: string
      avatarUrl?: string
      wins: number
      losses: number
      totalSets: number
    } | null = null

    session.participants.forEach((p) => {
      const uid = String(p.userId || p.id)
      const st = playerStatsMap[uid]
      if (!st || st.wins <= 0) return

      if (!bestPlayer || st.wins > bestPlayer.wins || (st.wins === bestPlayer.wins && st.losses < bestPlayer.losses)) {
        bestPlayer = {
          name: p.name || 'Tay vợt',
          avatarUrl: p.avatarUrl,
          wins: st.wins,
          losses: st.losses,
          totalSets: st.totalSets,
        }
      }
    })

    return bestPlayer
  }, [matches, session?.participants, playerStatsMap])

  // Calculate total session hours (giờ ca hiểu theo giờ Việt Nam)
  const totalSessionHours = useMemo(
    () => durationHours(session?.startTime, session?.endTime) ?? 2,
    [session?.startTime, session?.endTime]
  )

  // Sub-slot time windows (e.g. 13:00 - 15:00 vs 14:00 - 16:00)
  const subSlotWindows = useMemo(() => {
    if (!session?.startTime || !session?.endTime || totalSessionHours <= 2) return []
    const s = parseServerDateTime(session.startTime)
    const e = parseServerDateTime(session.endTime)
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return []

    const windows: { key: string; label: string; duration: number; timeRange: string }[] = []

    // Option 1: Full session
    windows.push({
      key: 'FULL',
      label: `Trọn ca (${totalSessionHours} tiếng)`,
      duration: totalSessionHours,
      timeRange: `${formatVnTime(s)} - ${formatVnTime(e)}`,
    })

    // Option 2: 2h Early (Ca đầu)
    const earlyEnd = new Date(s.getTime() + 2 * HOUR_MS)
    windows.push({
      key: 'EARLY_2H',
      label: '2 tiếng ca đầu',
      duration: 2.0,
      timeRange: `${formatVnTime(s)} - ${formatVnTime(earlyEnd)}`,
    })

    // Option 3: 2h Late (Ca sau)
    const lateStart = new Date(e.getTime() - 2 * HOUR_MS)
    if (lateStart.getTime() > s.getTime()) {
      windows.push({
        key: 'LATE_2H',
        label: '2 tiếng ca sau',
        duration: 2.0,
        timeRange: `${formatVnTime(lateStart)} - ${formatVnTime(e)}`,
      })
    }

    return windows
  }, [session?.startTime, session?.endTime, totalSessionHours])

  // Member join mutation
  const memberJoinMutation = useMutation({
    mutationFn: async (opts?: { durationHours?: number; slotWindow?: string }) => {
      const res = await api.post(`/sessions/${id}/join`, {
        durationHours: opts?.durationHours,
        slotWindow: opts?.slotWindow,
      })
      return res.data as Participant
    },
    onSuccess: async (participant) => {
      setShowJoinOptionModal(false)

      // Nếu là thành viên vãng lai lần đầu (có yêu cầu cọc > 0)
      if (Number(participant.depositAmount) > 0) {
        try {
          const qrRes = await api.get(`/sessions/participants/${participant.id}/deposit-qr`)
          setDepositQrData({ qrUrl: qrRes.data.qrUrl, participant })
          setShowMemberDepositModal(true)
        } catch (e) {
          showToast('Không thể tạo mã VietQR cọc, vui lòng liên hệ trực tiếp Host!', 'error')
        }
      } else {
        showToast('Đăng ký tham gia ca thành công!', 'success')
      }
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || err.message || 'Không thể tham gia ca!'
      if (err.response?.status === 401) {
        showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!', 'error')
      } else {
        showToast(msg, 'error')
      }
    },
  })

  // Điểm danh xong: số buổi, phần thưởng chuyên cần, lịch điểm danh và danh sách ca đều thay đổi
  const invalidateAfterCheckin = () => {
    queryClient.invalidateQueries({ queryKey: ['session', id] })
    queryClient.invalidateQueries({ queryKey: ['sessions'] })
    queryClient.invalidateQueries({ queryKey: ['my-profile'] })
    queryClient.invalidateQueries({ queryKey: ['loyalty-rewards'] })
    queryClient.invalidateQueries({ queryKey: ['attendance-history'] })
    queryClient.invalidateQueries({ queryKey: ['leaderboards'] })
  }

  // Instant Token Checkin (No GPS friction). Trả về thông báo lỗi (nếu có) để nơi gọi xử lý tiếp.
  const handleCheckinSubmit = async (tokenToUse?: string): Promise<{ ok: boolean; error?: string }> => {
    const tokenVal = (tokenToUse || checkinTokenInput).trim().toUpperCase()
    setCheckinError('')
    if (!tokenVal) {
      const msg = 'Vui lòng nhập hoặc quét mã Token điểm danh!'
      setCheckinError(msg)
      return { ok: false, error: msg }
    }

    setCheckinSubmitting(true)
    try {
      await api.post(`/sessions/${id}/checkin`, {
        token: tokenVal,
        durationHours: checkinDurationHours,
      })
      setCheckinSuccess(true)
      showToast('Điểm danh thành công! Chúc bạn chơi vui vẻ 🏸', 'success')
      invalidateAfterCheckin()
      return { ok: true }
    } catch (err: any) {
      const msg = getErrorMessage(err, 'Điểm danh thất bại!')
      setCheckinError(msg)
      return { ok: false, error: msg }
    } finally {
      setCheckinSubmitting(false)
    }
  }

  // Auto handle URL token parameter (?token=4ECDACC6 or /sessions/1?token=4ECDACC6)
  // Xử lý đúng 1 lần (ref) rồi xóa ?token= khỏi URL: tải lại dữ liệu / quay lại app không mở lại popup.
  useEffect(() => {
    const tokenFromUrl = searchParams.get('token')
    if (!tokenFromUrl || !session || tokenHandledRef.current) return
    const cleanToken = tokenFromUrl.trim().toUpperCase()

    // If user not logged in yet, prompt and redirect to login preserving token
    if (!user) {
      tokenHandledRef.current = true
      showToast('Vui lòng đăng nhập để hoàn tất điểm danh ca đánh này!', 'info')
      navigate(`/login?redirect=${encodeURIComponent(`/sessions/${id}?token=${cleanToken}`)}`)
      return
    }

    tokenHandledRef.current = true
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('token')
    setSearchParams(nextParams, { replace: true })

    const currentUserParticipant = findMyParticipant(session)
    if (currentUserParticipant?.checkinStatus === 'CHECKED_IN') {
      showToast('Bạn đã điểm danh ca này rồi!', 'info')
      return
    }

    setCheckinTokenInput(cleanToken)
    setShowCheckinModal(true)

    // If user is already registered in this session and hasn't checked in yet, auto-trigger checkin
    if (currentUserParticipant) {
      handleCheckinSubmit(cleanToken)
    }
  }, [searchParams, session, user])

  // Mở form nhập mã điểm danh
  const openManualCheckin = (errorMessage?: string) => {
    setCheckinSuccess(false)
    setCheckinError(errorMessage || '')
    setShowCheckinModal(true)
  }

  const handleOpenDepositQr = async (participant: Participant) => {
    if (depositQrLoading) return
    setDepositQrLoading(true)
    try {
      const qrRes = await api.get(`/sessions/participants/${participant.id}/deposit-qr`)
      setDepositQrData({ qrUrl: qrRes.data.qrUrl, participant })
      setShowMemberDepositModal(true)
    } catch (err: any) {
      showToast(getErrorMessage(err, 'Không thể tạo mã VietQR cọc!'), 'error')
    } finally {
      setDepositQrLoading(false)
    }
  }

  const handleOpenFinalPaymentQr = async (participantId: number) => {
    if (paymentPending) return
    setPaymentPending('VIETQR')
    try {
      // Ghi nhận ý định thanh toán VietQR để Host thấy trên bảng điều khiển
      await api.post(`/sessions/participants/${participantId}/select-payment-method`, {
        paymentMethod: 'VIETQR',
      })
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      const res = await api.get(`/sessions/participants/${participantId}/payment-qr`)
      if (res.data?.qrUrl) {
        setShowPaymentQrModal(res.data.qrUrl)
      } else {
        showToast('Không thể tạo mã QR thanh toán!', 'error')
      }
    } catch (err: any) {
      console.error('QR Payment Error:', err)
      showToast(getErrorMessage(err, 'Không thể tạo mã QR thanh toán! Vui lòng kiểm tra kết nối và thử lại.'), 'error')
    } finally {
      setPaymentPending(null)
    }
  }

  const handleSelectCashPayment = async (participantId: number) => {
    if (paymentPending) return
    setPaymentPending('CASH')
    try {
      await api.post(`/sessions/participants/${participantId}/select-payment-method`, {
        paymentMethod: 'CASH',
      })
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      // Chỉ báo "Host đã ghi nhận" khi server thật sự lưu thành công
      setShowCashNoticeModal(true)
    } catch (err: any) {
      showToast(getErrorMessage(err, 'Không thể ghi nhận hình thức Tiền mặt, vui lòng thử lại!'), 'error')
    } finally {
      setPaymentPending(null)
    }
  }

  // Đối soát tức thì qua SePay API phòng trường hợp Webhook bị trễ
  const handleReconcilePayment = async (participantId: number) => {
    if (reconcilingId !== null) return
    setReconcilingId(participantId)
    try {
      const res = await api.post(`/sepay/reconcile/${participantId}`)
      queryClient.invalidateQueries({ queryKey: ['session', id] })
      if (res.data?.matched) {
        showToast('🎉 Đối soát thành công! Hệ thống đã ghi nhận thanh toán SePay.', 'success')
      } else {
        showToast(
          res.data?.message || 'Chưa tìm thấy giao dịch ngân hàng khớp mã. Bạn vui lòng đợi 30s-1p rồi thử lại nhé!',
          'info'
        )
      }
    } catch (err: any) {
      showToast(getErrorMessage(err, 'Lỗi kết nối khi đối soát thanh toán. Vui lòng thử lại!'), 'error')
    } finally {
      setReconcilingId(null)
    }
  }

  // Tự động phát hiện khi chuyển khoản thành công: bắn toast mừng và tự đóng modal QR
  useEffect(() => {
    if (!session?.participants) return
    const me = findMyParticipant(session)
    if (!me) return

    // 1. Khi đang mở modal Cọc và trạng thái đã chuyển thành PAID
    if (showMemberDepositModal && me.depositStatus === 'PAID') {
      showToast('🎉 Đã nhận cọc thành công! Slot của bạn đã được xác nhận.', 'success')
      const timer = setTimeout(() => {
        setShowMemberDepositModal(false)
        setDepositQrData(null)
      }, 800)
      return () => clearTimeout(timer)
    }

    // 2. Khi đang mở modal Thanh toán sân cuối buổi và trạng thái đã chuyển thành PAID
    if (showPaymentQrModal && me.paymentStatus === 'PAID') {
      showToast('🎉 Thanh toán thành công! Cảm ơn bạn đã tham gia ca đấu.', 'success')
      const timer = setTimeout(() => {
        setShowPaymentQrModal(null)
      }, 800)
      return () => clearTimeout(timer)
    }
  }, [session?.participants, showMemberDepositModal, showPaymentQrModal])

  if (isError && !session) {
    const notFound = (sessionError as any)?.response?.status === 404
    return (
      <div className="max-w-md mx-auto py-16">
        <div role="alert" className="saas-card rounded-3xl p-6 sm:p-8 text-center space-y-4 border border-slate-200">
          <DuckMascot size={56} rounded="2xl" className="mx-auto opacity-80" />
          <div className="space-y-1">
            <h2 className="text-lg font-black text-slate-950">
              {notFound ? 'Không tìm thấy ca đánh' : 'Không tải được thông tin ca đánh'}
            </h2>
            <p className="text-sm text-slate-600">
              {notFound
                ? 'Ca đánh này không tồn tại hoặc đã bị xóa.'
                : getErrorMessage(sessionError, 'Vui lòng kiểm tra kết nối mạng và thử lại.')}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            {!notFound && (
              <button
                type="button"
                onClick={() => refetchSession()}
                disabled={sessionFetching}
                className="min-h-11 px-5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <RefreshCw size={15} className={sessionFetching ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{sessionFetching ? 'Đang thử lại...' : 'Thử lại'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-11 px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-bold"
            >
              Quay lại danh sách ca
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (isLoading || !session) {
    return (
      <div className="text-center py-24 text-slate-600 text-sm animate-pulse space-y-3">
        <DuckMascot size={48} rounded="xl" className="mx-auto" />
        <p className="font-semibold">Đang tải thông tin chi tiết ca đánh...</p>
      </div>
    )
  }

  // Find user participant info (Strictly match logged-in user by ID or Phone)
  const isUserParticipant = findMyParticipant(session)
  const isPendingDeposit = isUserParticipant && Number(isUserParticipant.depositAmount) > 0 && isUserParticipant.depositStatus !== 'PAID'
  const isCheckedIn = isUserParticipant?.checkinStatus === 'CHECKED_IN'
  // "Chỉ đánh 2 tiếng" lúc điểm danh chỉ có tác dụng khi ca có giá 2h cho hạng + giới tính của lượt này và chưa thanh toán
  const canChooseTwoHoursAtCheckin =
    !!isUserParticipant &&
    isUserParticipant.paymentStatus !== 'PAID' &&
    hasTwoHourPrice(session, !isUserParticipant.isGuest, isUserParticipant.gender)
  // Chỉ trừ cọc khi Host đã xác nhận nhận cọc (khớp remainingAmount do server tính)
  const depositDeducted =
    !!isUserParticipant && isUserParticipant.depositStatus === 'PAID' && Number(isUserParticipant.depositAmount) > 0
  const isFull = session.bookedSlots >= session.maxSlots
  const effectiveStatus = getEffectiveSessionStatus(session)
  const sessionClosed = isSessionClosed(effectiveStatus)
  const viewerIsHost = user?.role === 'HOST'
  const checkinTimeLabel = isUserParticipant?.checkinAt ? formatVnTime(isUserParticipant.checkinAt) : ''
  // Giá dự kiến cho người xem: ưu tiên server trả về (viewerPricing), thiếu thì tính cùng công thức PricingCalculator
  const viewerPricing = resolveViewerPricing(session, user)
  const requiresDeposit = resolveRequiresDeposit(session, user)
  const depositLabel = formatMoney(session.depositAmount)
  // Ca không có giá 2h cho người xem → chỉ còn lựa chọn full ca
  const joinWindows = subSlotWindows.filter((w) => w.key === 'FULL' || viewerPricing.twoHourPrice !== null)
  const sessionHoursLabel = durationHours(session.startTime, session.endTime)
  const twoHourRows = (memberTier: boolean) => {
    const male2h = memberTier ? session.memberMalePrice2h : session.guestMalePrice2h
    if (male2h === null || male2h === undefined) return null
    return {
      male: baseFee(session, memberTier, 'MALE', true),
      female: baseFee(session, memberTier, 'FEMALE', true),
    }
  }
  const member2h = twoHourRows(true)
  const guest2h = twoHourRows(false)
  const spinner = <Loader2 size={15} className="animate-spin" aria-hidden="true" />

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-slate-950 transition bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Quay lại danh sách ca</span>
        </button>
      </div>

      {/* Session MVP Highlight Box for all members and host */}
      {sessionMvp && (
        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 border-2 border-amber-400/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 relative overflow-hidden">
          <div className="flex items-center gap-3.5 sm:gap-4 relative z-10 min-w-0 flex-1">
            <div className="relative shrink-0">
              <DuckMascot
                src={sessionMvp.avatarUrl || '/duck-mascot.png'}
                size={54}
                rounded="xl"
                className="border-2 border-amber-400 shadow-sm"
              />
              <div className="absolute -top-2 -right-2 w-6 h-6 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center text-xs shadow-xs font-black">
                👑
              </div>
            </div>
            <div className="min-w-0 flex-1 pr-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold uppercase tracking-wider mb-1">
                <span>Vinh danh MVP Ca Đấu</span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-950 truncate" title={sessionMvp.name}>
                {sessionMvp.name}
              </h3>
              <p className="text-xs text-slate-700 mt-0.5">
                Thắng nhiều nhất: <b className="font-bold text-slate-950">{sessionMvp.wins} Thắng</b> (-{sessionMvp.losses} Thua) • {sessionMvp.totalSets} set
              </p>
            </div>
          </div>

          <div className="bg-amber-50/80 p-3.5 sm:p-4 rounded-xl border border-amber-200 text-left md:text-right shrink-0 relative z-10 md:max-w-xs">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-900 block">
              Phần thưởng MVP
            </span>
            <span className="font-bold text-xs sm:text-sm text-slate-950 block mt-0.5 whitespace-nowrap">
              🥤 Tặng 01 Nước giải khát Revive
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">
              (Host trao tặng trực tiếp tại sân)
            </span>
          </div>
        </div>
      )}

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Session Info & Pricing Card (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="saas-card rounded-3xl p-5 sm:p-8 space-y-6 relative">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                    effectiveStatus === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : effectiveStatus === 'UPCOMING'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : effectiveStatus === 'CANCELLED'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {SESSION_STATUS_LABEL[effectiveStatus]}
                </span>

                {session.courtNames && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {session.courtNames} ({session.courtCount || 2} sân)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Host tổ chức:</span>
                <span className="font-bold text-slate-900">{session.hostName}</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-950 leading-tight">
              {session.title}
            </h1>

            {/* Venue & Time Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 space-y-1.5">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <MapPin size={15} className="text-slate-400 shrink-0" />
                  <span>Địa điểm thi đấu</span>
                </div>
                <div>
                  <p className="text-slate-950 font-bold text-sm">{session.venueName}</p>
                  <p className="text-slate-500 text-xs leading-relaxed mt-0.5">{session.venueAddress}</p>
                </div>
              </div>

              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 space-y-1.5">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <Clock size={15} className="text-slate-400 shrink-0" />
                  <span>Khung giờ ca đánh</span>
                </div>
                <div>
                  <p className="text-slate-950 font-bold text-sm">
                    {formatSessionDateTime(session.startTime).time} - {formatSessionDateTime(session.endTime).time}
                  </p>
                  <p className="text-slate-500 text-xs font-medium mt-0.5">
                    {formatSessionDateTime(session.startTime).day}
                  </p>
                </div>
              </div>
            </div>

            {/* Pricing Matrix Banner */}
            <div className="bg-slate-50/80 rounded-2xl p-4 sm:p-5 border border-slate-200/80 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Bảng giá tham gia
                  </h3>
                </div>
                {sessionHoursLabel !== null && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 shadow-2xs">
                    <Clock size={13} className="text-slate-400 shrink-0" />
                    <span>Ca {sessionHoursLabel} tiếng</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Thành viên CLB */}
                <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <span className="text-xs text-slate-900 font-bold uppercase tracking-wide">
                      Thành viên CLB
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
                      Miễn cọc
                    </span>
                  </div>

                  {/* Giá Full ca */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      Full ca ({sessionHoursLabel || 3} tiếng)
                    </div>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-[11px] text-slate-500 font-medium block">Nam</span>
                        <span className="text-sm font-bold text-slate-900">
                          {Number(session.memberMalePrice).toLocaleString()}đ
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <span className="text-[11px] text-slate-500 font-medium">Nữ</span>
                          <span className="text-[9px] text-rose-600 bg-rose-50 border border-rose-100 px-1 py-0.2 rounded font-semibold">
                            Trợ giá
                          </span>
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          {Number(session.memberFemalePrice).toLocaleString()}đ
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tùy chọn 2 tiếng nếu có */}
                  {member2h && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-medium text-slate-400">
                        Đăng ký 2 tiếng
                      </div>
                      <div className="grid grid-cols-2 gap-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                        <div>
                          <span className="text-[11px] text-slate-500 font-medium block">Nam</span>
                          <span className="text-sm font-bold text-slate-900">
                            {formatMoney(member2h.male)}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <span className="text-[11px] text-slate-500 font-medium">Nữ</span>
                            <span className="text-[9px] text-rose-600 bg-rose-50 border border-rose-100 px-1 py-0.2 rounded font-semibold">
                              Trợ giá
                            </span>
                          </div>
                          <span className="text-sm font-bold text-slate-900">
                            {formatMoney(member2h.female)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Khách Vãng Lai */}
                <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <span className="text-xs text-slate-900 font-bold uppercase tracking-wide">
                      Khách Vãng Lai
                    </span>
                    {Number(session.depositAmount) > 0 ? (
                      <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 rounded-full">
                        Cọc {depositLabel} (lần đầu)
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
                        Miễn cọc
                      </span>
                    )}
                  </div>

                  {/* Giá Full ca */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      Full ca ({sessionHoursLabel || 3} tiếng)
                    </div>
                    <div className="grid grid-cols-2 gap-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-[11px] text-slate-500 font-medium block">Nam</span>
                        <span className="text-sm font-bold text-slate-900">
                          {Number(session.guestMalePrice).toLocaleString()}đ
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <span className="text-[11px] text-slate-500 font-medium">Nữ</span>
                          <span className="text-[9px] text-rose-600 bg-rose-50 border border-rose-100 px-1 py-0.2 rounded font-semibold">
                            Trợ giá
                          </span>
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          {Number(session.guestFemalePrice).toLocaleString()}đ
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tùy chọn 2 tiếng nếu có */}
                  {guest2h && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-medium text-slate-400">
                        Đăng ký 2 tiếng
                      </div>
                      <div className="grid grid-cols-2 gap-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                        <div>
                          <span className="text-[11px] text-slate-500 font-medium block">Nam</span>
                          <span className="text-sm font-bold text-slate-900">
                            {formatMoney(guest2h.male)}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <span className="text-[11px] text-slate-500 font-medium">Nữ</span>
                            <span className="text-[9px] text-rose-600 bg-rose-50 border border-rose-100 px-1 py-0.2 rounded font-semibold">
                              Trợ giá
                            </span>
                          </div>
                          <span className="text-sm font-bold text-slate-900">
                            {formatMoney(guest2h.female)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Bar for User Booking / Checkin */}
            <div className="space-y-3 pt-2">
              {user?.role === 'HOST' && (
                <button
                  onClick={() => navigate(`/host/session/${session.id}`)}
                  className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl flex items-center justify-center gap-2 text-xs transition active:scale-95 shadow-md shadow-rose-600/20"
                >
                  <Shield size={16} />
                  <span>Mở Host Panel: Bắt Kèo Đấu & Quản Lý Ca</span>
                </button>
              )}

              {sessionClosed ? (
                <div
                  data-testid="session-closed-notice"
                  className={`w-full py-3.5 px-3 border font-bold rounded-xl text-center flex flex-col items-center justify-center gap-0.5 text-sm sm:text-xs shadow-sm ${
                    effectiveStatus === 'CANCELLED'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <span className="font-black">{effectiveStatus === 'CANCELLED' ? 'Ca đã bị hủy' : 'Ca đã kết thúc'}</span>
                  <span className="font-semibold text-[11px]">Đã đóng đăng ký tham gia</span>
                </div>
              ) : isPendingDeposit ? (
                /* Thành viên vãng lai lần đầu: Bắt buộc chuyển khoản cọc và chờ Host duyệt mới mở giao diện tham gia */
                <div className="p-5 bg-amber-50/90 border-2 border-dashed border-amber-300 rounded-2xl space-y-4 shadow-sm text-center">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-200 text-amber-950 font-black rounded-full text-xs animate-pulse">
                      ⏳ Đang chờ Host xác nhận cọc ({Number(isUserParticipant.depositAmount).toLocaleString('vi-VN')}đ)
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm pt-1">
                      Bạn đã đăng ký slot thành công! Vui lòng hoàn tất chuyển khoản cọc.
                    </h4>
                    <p className="text-xs text-slate-600">
                      Sau khi Host xác nhận đã nhận cọc, bạn sẽ được tự động mở đầy đủ chức năng Điểm danh QR và Thanh toán tại sân.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                    <button
                      onClick={() => handleOpenDepositQr(isUserParticipant)}
                      disabled={depositQrLoading}
                      aria-busy={depositQrLoading}
                      className="w-full sm:w-auto min-h-11 px-5 py-2.5 bg-slate-950 hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm sm:text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-95 disabled:active:scale-100"
                    >
                      {depositQrLoading ? spinner : <QrCode size={15} />}
                      <span>
                        {depositQrLoading
                          ? 'Đang tạo mã VietQR...'
                          : `Xem lại mã VietQR Cọc ${Number(isUserParticipant.depositAmount).toLocaleString('vi-VN')}đ`}
                      </span>
                    </button>
                  </div>
                </div>
              ) : isUserParticipant ? (
                <div className="space-y-3">
                  {/* Trạng thái điểm danh & nút checkin nếu chưa đến */}
                  {isCheckedIn ? (
                    <div className="w-full py-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold rounded-xl text-center flex items-center justify-center gap-2 text-sm shadow-sm">
                      <CheckCircle2 size={18} className="text-emerald-600" />
                      <span>Đã điểm danh lúc {checkinTimeLabel}</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-xl text-xs text-indigo-900 flex items-center justify-between">
                        <span className="font-semibold">Bạn đã đăng ký slot thành công!</span>
                        <span className="font-bold text-[11px] px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-md">
                          Chưa điểm danh
                        </span>
                      </div>
                      <button
                        onClick={() => openManualCheckin()}
                        className="w-full min-h-11 py-3 bg-slate-900 hover:bg-slate-800 font-bold text-white rounded-xl flex items-center justify-center gap-2 text-sm sm:text-xs transition active:scale-95 shadow-sm"
                      >
                        <QrCode size={16} />
                        <span>Nhập mã Token điểm danh</span>
                      </button>
                    </div>
                  )}

                  {/* Thanh toán VietQR & Tiền mặt cho thành viên & khách */}
                  {isUserParticipant.paymentStatus === 'PAID' ? (
                    <div className="w-full py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold rounded-2xl text-center flex items-center justify-center gap-2 text-xs shadow-xs">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      <span>Đã thanh toán tiền sân ({isUserParticipant.paymentMethod === 'CASH' ? 'Tiền mặt' : 'VietQR'})</span>
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/60">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-3.5 bg-amber-500 rounded-full" />
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                            Thanh toán tiền sân
                          </span>
                        </div>
                        <span className="text-base font-black text-slate-950 font-mono">
                          {Number(isUserParticipant.remainingAmount).toLocaleString('vi-VN')}đ
                        </span>
                      </div>

                      {/* Chi tiết khấu trừ cọc và voucher nếu có */}
                      <div className="text-[11px] text-slate-600 space-y-1.5 bg-white p-3 rounded-xl border border-slate-200/80">
                        <div className="flex justify-between">
                          <span>Giá gốc ca đánh:</span>
                          <span className="font-semibold text-slate-800">{Number(isUserParticipant.baseFee || isUserParticipant.finalFee).toLocaleString('vi-VN')}đ</span>
                        </div>
                        {Number(isUserParticipant.adjustmentAmount) !== 0 && (
                          <div className="flex justify-between text-rose-600 font-semibold">
                            <span>{isUserParticipant.adjustmentReason || 'Ưu đãi / Giảm giá'}:</span>
                            <span>{Number(isUserParticipant.adjustmentAmount) > 0 ? '+' : ''}{Number(isUserParticipant.adjustmentAmount).toLocaleString('vi-VN')}đ</span>
                          </div>
                        )}
                        {depositDeducted && (
                          <div className="flex justify-between text-emerald-700 font-medium">
                            <span>Đã cọc giữ chỗ (Khấu trừ):</span>
                            <span>- {Number(isUserParticipant.depositAmount).toLocaleString('vi-VN')}đ</span>
                          </div>
                        )}
                        <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-100">
                          <span>Số tiền cần thanh toán:</span>
                          <span className="font-mono text-xs">{Number(isUserParticipant.remainingAmount).toLocaleString('vi-VN')}đ</span>
                        </div>
                      </div>

                      {/* Intended payment status notice */}
                      {isUserParticipant.paymentMethod && (
                        <div className="text-xs text-slate-600 bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center justify-between shadow-2xs">
                          <span className="font-medium">Hình thức đã chọn:</span>
                          <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                            {isUserParticipant.paymentMethod === 'VIETQR' ? (
                              <>
                                <QrCode size={13} className="text-slate-500" />
                                <span>Chuyển khoản VietQR</span>
                              </>
                            ) : (
                              <>
                                <HandCoins size={13} className="text-slate-500" />
                                <span>Tiền mặt tại sân</span>
                              </>
                            )}
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <button
                          onClick={() => handleOpenFinalPaymentQr(isUserParticipant.id)}
                          disabled={paymentPending !== null}
                          aria-busy={paymentPending === 'VIETQR'}
                          className={`min-h-11 py-2.5 font-bold rounded-xl flex items-center justify-center gap-2 transition shadow-xs text-sm sm:text-xs disabled:opacity-60 disabled:cursor-not-allowed ${
                            isUserParticipant.paymentMethod === 'VIETQR'
                              ? 'bg-slate-900 hover:bg-slate-800 text-white ring-2 ring-slate-400'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          {paymentPending === 'VIETQR' ? spinner : <QrCode size={15} />}
                          <span>{paymentPending === 'VIETQR' ? 'Đang tạo mã QR...' : 'Quét VietQR chuyển khoản'}</span>
                        </button>

                        <button
                          onClick={() => handleSelectCashPayment(isUserParticipant.id)}
                          disabled={paymentPending !== null}
                          aria-busy={paymentPending === 'CASH'}
                          className={`min-h-11 py-2.5 px-3 rounded-xl font-bold text-sm sm:text-xs flex items-center justify-center gap-2 text-center transition border disabled:opacity-60 disabled:cursor-not-allowed ${
                            isUserParticipant.paymentMethod === 'CASH'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 ring-2 ring-emerald-200'
                              : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 shadow-2xs'
                          }`}
                        >
                          {paymentPending === 'CASH' ? spinner : <HandCoins size={15} className="text-slate-500" />}
                          <span>{paymentPending === 'CASH' ? 'Đang gửi cho Host...' : 'Trả tiền mặt cho Host'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : user ? (
                <button
                  disabled={isFull || memberJoinMutation.isPending}
                  onClick={() => {
                    if (totalSessionHours > 2 && joinWindows.length > 1) {
                      setSelectedSlotWindow('FULL')
                      setSelectedDurationHours(undefined)
                      setShowJoinOptionModal(true)
                    } else {
                      memberJoinMutation.mutate({})
                    }
                  }}
                  className="w-full py-3.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 font-bold text-white rounded-xl flex items-center justify-center gap-2 text-sm transition active:scale-95 shadow-sm text-center"
                >
                  <Users size={16} className="shrink-0" />
                  <span className="truncate">
                    {isFull
                      ? 'Hết Slot Tham Gia'
                      : user.role === 'HOST'
                      ? 'Đăng ký tham gia (Host)'
                      : requiresDeposit
                      ? `Đăng ký tham gia (Cọc ${depositLabel})`
                      : user.membershipType === 'FIXED'
                      ? 'Đăng ký tham gia (Cố định)'
                      : 'Đăng ký tham gia (Miễn cọc)'}
                  </span>
                </button>
              ) : (
                <button
                  onClick={() => navigate(`/login?redirect=${encodeURIComponent(`/sessions/${session.id}`)}`)}
                  className="w-full py-4 bg-slate-900 hover:bg-slate-800 font-bold text-white rounded-xl flex items-center justify-center gap-2 text-sm transition active:scale-95 shadow-sm"
                >
                  <ShieldCheck size={18} className="text-rose-400" />
                  <span>Đăng nhập hoặc Đăng ký để tham gia ca đánh</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Participant Roster (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="saas-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users size={16} className="text-slate-900" />
                  <span>Danh sách tay vợt trong ca</span>
                </h2>
              </div>
              <div className="text-right">
                <span className="text-base font-black text-slate-900">{session.bookedSlots}</span>
                <span className="text-xs text-slate-500 font-medium">/{session.maxSlots} Slots</span>
              </div>
            </div>

            <div className="space-y-2 lg:max-h-[500px] lg:overflow-y-auto lg:pr-1">
              {session.participants?.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs">Chưa có ai đăng ký ca này</div>
              ) : (
                session.participants?.map((p, idx) => {
                  const uid = String(p.userId || p.id)
                  const stats = playerStatsMap[uid] || { totalSets: 0, wins: 0, losses: 0 }
                  const phoneLabel = formatParticipantPhone(p.phone, viewerIsHost)

                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-xl text-xs hover:border-slate-300 transition shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-center font-bold text-slate-600 flex items-center justify-center text-xs shrink-0">
                          {idx + 1}
                        </span>
                        <DuckMascot
                          src={p.avatarUrl || '/duck-mascot.png'}
                          size={36}
                          rounded="xl"
                          className="border border-slate-200 shadow-2xs shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 truncate">{p.name}</span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded font-bold shrink-0 ${
                                p.gender === 'FEMALE'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {p.gender === 'FEMALE' ? 'Nữ' : 'Nam'}
                            </span>
                            {p.isGuest ? (
                              <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded font-bold shrink-0">
                                Vãng lai
                              </span>
                            ) : (
                              <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded font-bold shrink-0">
                                Cố định
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded border shrink-0 ${
                                stats.totalSets === 0
                                  ? 'bg-slate-50 text-slate-500 border-slate-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              🏸 {stats.totalSets} set ({stats.wins}W - {stats.losses}L)
                            </span>
                            {phoneLabel && (
                              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">{phoneLabel}</span>
                            )}
                            {p.slotWindow && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md shrink-0">
                                <Clock size={11} className="text-slate-400" />
                                <span>{p.slotWindow}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex flex-col items-end justify-center min-w-[76px]">
                        {p.checkinStatus === 'CHECKED_IN' ? (
                          <span className="inline-flex items-center justify-center text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                            ✓ Đã đến
                          </span>
                        ) : Number(p.depositAmount) > 0 && p.depositStatus !== 'PAID' ? (
                          <span className="inline-flex items-center justify-center text-xs font-bold px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 animate-pulse whitespace-nowrap">
                            Chờ cọc
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 whitespace-nowrap">
                            Chưa đến
                          </span>
                        )}
                        <span className="block text-xs text-slate-600 font-medium mt-1 whitespace-nowrap">
                          {p.paymentStatus === 'PAID'
                            ? 'Đã xong'
                            : `Thu: ${Number(p.remainingAmount).toLocaleString()}đ`}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Member First-Time Deposit VietQR Modal */}
      <BottomSheet
        open={showMemberDepositModal && !!depositQrData}
        onClose={() => {
          setShowMemberDepositModal(false)
          setDepositQrData(null)
        }}
        closeOnBackdrop={false}
        labelledBy="deposit-qr-title"
        bodyClassName="space-y-4 text-center"
        footer={
          <div className="space-y-2 w-full">
            <button
              onClick={() => handleReconcilePayment(depositQrData!.participant.id)}
              disabled={reconcilingId !== null}
              className="w-full min-h-11 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl text-sm sm:text-xs shadow-xs flex items-center justify-center gap-2 transition"
            >
              {reconcilingId === depositQrData?.participant.id ? (
                <>
                  {spinner}
                  <span>Đang kiểm tra giao dịch...</span>
                </>
              ) : (
                <>
                  <RefreshCw size={14} />
                  <span>Kiểm tra thanh toán ngay</span>
                </>
              )}
            </button>
            <button
              onClick={() => {
                setShowMemberDepositModal(false)
                setDepositQrData(null)
              }}
              className="w-full min-h-11 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm sm:text-xs transition"
            >
              Đóng cửa sổ
            </button>
          </div>
        }
      >
        {depositQrData && (
          <>
            <div>
              <h3 id="deposit-qr-title" className="font-bold text-base text-slate-900">Quét VietQR cọc giữ chỗ (Lần đầu)</h3>
              <p className="text-xs text-slate-600 mt-1">
                Số tiền cọc: <b className="text-rose-600 text-sm font-bold">{formatMoney(depositQrData.participant.depositAmount ?? session.depositAmount)}</b>
              </p>
            </div>

            <div className="bg-white p-3 rounded-2xl inline-block shadow-sm border border-slate-200">
              <img src={depositQrData.qrUrl} alt="VietQR Deposit" className="w-52 h-52 mx-auto object-contain" />
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs space-y-1.5">
              <div className="flex justify-between gap-2 text-slate-800 items-center">
                <span className="font-semibold">Nội dung CK:</span>
                <span className="font-mono font-bold text-slate-950 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                  COC SF{depositQrData.participant.id}{depositQrData.participant.name ? ` ${depositQrData.participant.name.toUpperCase()}` : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-200/80">
                Hệ thống tự động duyệt thanh toán trong vài giây sau khi chuyển khoản. Tiền cọc sẽ được khấu trừ trực tiếp vào tiền sân khi bạn đến đánh.
              </p>
            </div>
          </>
        )}
      </BottomSheet>

      {/* Manual Check-in Modal */}
      <BottomSheet
        open={showCheckinModal}
        onClose={() => {
          setShowCheckinModal(false)
          setCheckinSuccess(false)
        }}
        labelledBy="manual-checkin-title"
        bodyClassName="space-y-4"
        footer={
          checkinSuccess ? (
            <button
              onClick={() => {
                setShowCheckinModal(false)
                setCheckinSuccess(false)
              }}
              className="w-full min-h-11 py-2.5 bg-slate-900 text-white font-bold text-sm sm:text-xs rounded-xl"
            >
              Xác nhận
            </button>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={() => setShowCheckinModal(false)}
                className="flex-1 min-h-11 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm sm:text-xs rounded-xl"
              >
                Hủy
              </button>
              <button
                disabled={checkinSubmitting || !checkinTokenInput}
                aria-busy={checkinSubmitting}
                onClick={() => handleCheckinSubmit()}
                className="flex-1 min-h-11 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-xs rounded-xl shadow-sm flex items-center justify-center gap-2"
              >
                {checkinSubmitting && spinner}
                <span>{checkinSubmitting ? 'Đang xác nhận...' : 'Xác nhận'}</span>
              </button>
            </div>
          )
        }
      >
        <div className="text-center px-8">
          <h3 id="manual-checkin-title" className="font-black text-base text-slate-900">Điểm danh 1-Chạm</h3>
          <p className="text-xs text-slate-600 mt-1">
            Nhập hoặc quét mã Token hiển thị trên màn hình Host
          </p>
        </div>

        {checkinSuccess ? (
          <div className="py-4 text-center space-y-3">
            <CheckCircle2 size={44} className="text-emerald-600 mx-auto" />
            <h4 className="font-bold text-sm text-emerald-800">Điểm danh thành công!</h4>
          </div>
        ) : (
          <div className="space-y-3.5">
            {checkinError && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                <AlertCircle size={15} className="shrink-0" />
                <span>{checkinError}</span>
              </div>
            )}

            <div>
              <label htmlFor="checkin-token-input" className="block text-xs font-bold text-slate-700 mb-1.5">
                Mã Token (8 ký tự)
              </label>
              <input
                id="checkin-token-input"
                type="text"
                maxLength={8}
                placeholder="VD: A1B2C3D4"
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                value={checkinTokenInput}
                onChange={(e) => setCheckinTokenInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && checkinTokenInput && !checkinSubmitting) handleCheckinSubmit()
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-center text-lg font-mono font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {canChooseTwoHoursAtCheckin && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Thời lượng bạn chơi hôm nay
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckinDurationHours(undefined)}
                    className={`min-h-11 py-2 px-2 rounded-xl font-bold text-sm sm:text-xs border transition ${
                      checkinDurationHours === undefined
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    Toàn bộ ca
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckinDurationHours(2.0)}
                    className={`min-h-11 py-2 px-2 rounded-xl font-bold text-sm sm:text-xs border transition ${
                      checkinDurationHours === 2.0
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    Chỉ đánh 2 Tiếng
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Member Time Slot & Duration Selection Modal for >2h Sessions */}
      <BottomSheet
        open={showJoinOptionModal}
        onClose={() => setShowJoinOptionModal(false)}
        labelledBy="join-option-title"
        title={`Chọn Khung Giờ Đánh (${totalSessionHours} tiếng)`}
        bodyClassName="space-y-4"
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowJoinOptionModal(false)}
              className="flex-1 min-h-11 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm sm:text-xs rounded-xl transition"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={memberJoinMutation.isPending}
              aria-busy={memberJoinMutation.isPending}
              onClick={() => {
                const chosenWindow = subSlotWindows.find((w) => w.key === selectedSlotWindow)
                const slotWindowStr = chosenWindow && chosenWindow.key !== 'FULL'
                  ? `${chosenWindow.timeRange} (${chosenWindow.key === 'EARLY_2H' ? 'Ca đầu' : 'Ca sau'})`
                  : undefined
                memberJoinMutation.mutate({
                  durationHours: selectedDurationHours,
                  slotWindow: slotWindowStr,
                })
              }}
              className="flex-1 min-h-11 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-2"
            >
              {memberJoinMutation.isPending ? (
                <>
                  {spinner}
                  <span>Đang đăng ký...</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>Xác nhận</span>
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="space-y-2.5" role="radiogroup" aria-label="Khung giờ đánh">
          {joinWindows.map((win) => {
            const isSelected = selectedSlotWindow === win.key
            const is2h = win.key !== 'FULL'
            const price = is2h ? viewerPricing.twoHourPrice : viewerPricing.fullPrice
            const isMember = viewerPricing.memberTier

            return (
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                key={win.key}
                onClick={() => {
                  setSelectedSlotWindow(win.key)
                  setSelectedDurationHours(win.duration === totalSessionHours ? undefined : win.duration)
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-bold truncate ${isSelected ? 'text-slate-950' : 'text-slate-800'}`}>
                        {win.label}
                      </span>
                      {win.key === 'FULL' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700">
                          Full
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 font-medium">
                      <Clock size={13} className="text-slate-400 shrink-0" />
                      <span>{win.timeRange}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right pl-3 shrink-0">
                  <span className={`text-sm font-bold block ${isSelected ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {formatMoney(price)}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {isMember ? 'Thành viên' : 'Vãng lai'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </BottomSheet>

      {/* Final Bill QR Modal */}
      <BottomSheet
        open={!!showPaymentQrModal}
        onClose={() => setShowPaymentQrModal(null)}
        title="Quét VietQR thanh toán tiền sân"
        bodyClassName="space-y-4 text-center"
        footer={
          <div className="space-y-2 w-full">
            {isUserParticipant && (
              <button
                onClick={() => handleReconcilePayment(isUserParticipant.id)}
                disabled={reconcilingId !== null}
                className="w-full min-h-11 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl text-sm sm:text-xs shadow-xs flex items-center justify-center gap-2 transition"
              >
                {reconcilingId === isUserParticipant.id ? (
                  <>
                    {spinner}
                    <span>Đang kiểm tra giao dịch...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={14} />
                    <span>Kiểm tra thanh toán ngay</span>
                  </>
                )}
              </button>
            )}
            <button
              onClick={() => setShowPaymentQrModal(null)}
              className="w-full min-h-11 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm sm:text-xs transition"
            >
              Đóng cửa sổ
            </button>
          </div>
        }
      >
        {showPaymentQrModal && (
          <div className="bg-white p-3 rounded-2xl inline-block border border-slate-200 shadow-sm">
            <img src={showPaymentQrModal} alt="VietQR Final Payment" className="w-52 h-52 mx-auto object-contain" />
          </div>
        )}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5 text-slate-700">
          <p className="font-semibold text-slate-900">
            Quét mã bằng ứng dụng ngân hàng bất kỳ để thanh toán đúng số tiền.
          </p>
          {isUserParticipant && (
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <span className="text-[11px] text-slate-500 font-medium">Nội dung CK:</span>
              <span className="font-mono text-xs text-slate-900 bg-white py-0.5 px-2 rounded border border-slate-200 font-bold shadow-2xs">
                SF{isUserParticipant.id}{isUserParticipant.name ? ` ${isUserParticipant.name.toUpperCase()}` : ''}
              </span>
            </div>
          )}
          <p className="text-[11px] text-slate-500 pt-0.5">
            Hệ thống tự động duyệt thanh toán qua SePay trong vài giây sau khi chuyển khoản.
          </p>
        </div>
      </BottomSheet>

      {/* Cash Payment Notice Modal */}
      <BottomSheet
        open={showCashNoticeModal}
        onClose={() => setShowCashNoticeModal(false)}
        labelledBy="cash-notice-title"
        bodyClassName="space-y-5 text-center"
        footer={
          <button
            onClick={() => setShowCashNoticeModal(false)}
            className="w-full min-h-11 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm sm:text-xs shadow-md active:scale-95 transition"
          >
            Dạ vâng, mình nhớ rồi ạ! 🥰
          </button>
        }
      >
        <DuckMascot size={56} rounded="2xl" className="mx-auto shadow-md border border-slate-200" />

        <div className="space-y-2">
          <h3 id="cash-notice-title" className="font-black text-base text-slate-900">
            Host đã ghi nhận hình thức Tiền mặt! 💵
          </h3>
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 font-medium leading-relaxed">
            ✨ Host đã nhận được thông tin bạn chọn trả tiền mặt tại sân.
            <p className="mt-1 font-bold text-rose-600">
              💖 Mong khách iu có mặt đúng giờ và hong bùng slot nà! 🏸
            </p>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
