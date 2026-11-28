import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import React from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SessionDetailView } from '../views/SessionDetailView'
import { ToastProvider } from '../components/ToastProvider'
import { useAuthStore } from '../store/useAuthStore'
import { api } from '../lib/api'

vi.mock('../lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

vi.mock('../components/QrCameraScanner', () => ({ QrCameraScanner: () => null }))

const hour = 60 * 60 * 1000
const toLocalIso = (ms: number) => {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`
}

const me = { id: 7, fullName: 'Thành Viên', phone: '0900000007', role: 'MEMBER', gender: 'MALE', membershipType: 'CASUAL', sessionsAttended: 3 }

const buildSession = (mine: Record<string, unknown>, sessionOver: Record<string, unknown> = {}) => ({
  id: 5,
  title: 'Ca Tiền Test',
  venueName: 'Sân Test',
  venueAddress: '1 Đường A',
  hostName: 'Host',
  startTime: toLocalIso(Date.now() - 0.5 * hour),
  endTime: toLocalIso(Date.now() + 2.5 * hour),
  status: 'ACTIVE',
  maxSlots: 16,
  bookedSlots: 1,
  memberMalePrice: 50000,
  memberFemalePrice: 40000,
  guestMalePrice: 60000,
  guestFemalePrice: 50000,
  depositAmount: 20000,
  ...sessionOver,
  participants: [
    {
      id: 101,
      sessionId: 5,
      userId: 7,
      name: 'Thành Viên',
      phone: '0900000007',
      isGuest: true,
      gender: 'MALE',
      checkinStatus: 'PENDING',
      depositStatus: 'NONE',
      depositAmount: 0,
      baseFee: 60000,
      adjustmentAmount: 0,
      finalFee: 60000,
      remainingAmount: 60000,
      paymentStatus: 'UNPAID',
      ...mine,
    },
  ],
})

const renderWith = (session: unknown) => {
  ;(api.get as any).mockImplementation((url: string) => {
    if (url === '/sessions/5') return Promise.resolve({ data: session })
    if (url === '/matches/session/5') return Promise.resolve({ data: [] })
    return Promise.reject(new Error(`unexpected GET ${url}`))
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/sessions/5']}>
          <Routes>
            <Route path="/sessions/:id" element={<SessionDetailView />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}

describe('SessionDetailView - tiền & trạng thái điểm danh tại sân', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().setAuth(me as any, 'tok')
  })

  it('hiển thị thông báo chờ Host điểm danh khi người chơi chưa check-in tại sân', async () => {
    renderWith(buildSession({ checkinStatus: 'PENDING' }))
    expect(await screen.findByText(/Host sẽ điểm danh khi bạn đến sân/i)).toBeInTheDocument()
    expect(screen.getByText('Chưa đến sân')).toBeInTheDocument()
  })

  it('hiển thị trạng thái đã điểm danh khi Host đã xác nhận', async () => {
    renderWith(buildSession({ checkinStatus: 'CHECKED_IN', checkinAt: '2026-11-29T08:30:00' }))
    expect(await screen.findByText(/Đã điểm danh lúc/i)).toBeInTheDocument()
  })

  it('cọc chưa được Host xác nhận: KHÔNG hiện dòng khấu trừ cọc, tiền thu theo remainingAmount từ server', async () => {
    renderWith(buildSession({ depositStatus: 'PENDING', depositAmount: 20000, remainingAmount: 60000 }))
    expect(await screen.findByText('Ca Tiền Test')).toBeInTheDocument()
    expect(screen.queryByText(/Đã cọc giữ chỗ \(Khấu trừ\)/)).not.toBeInTheDocument()
    expect(screen.getByText(/^Thu: 60[.,]000đ$/)).toBeInTheDocument()
  })

  it('cọc đã PAID: hiện dòng khấu trừ và số tiền còn lại do server trả', async () => {
    renderWith(buildSession({ depositStatus: 'PAID', depositAmount: 20000, remainingAmount: 40000 }))
    expect(await screen.findByText(/Đã cọc giữ chỗ \(Khấu trừ\)/)).toBeInTheDocument()
    expect(screen.getByText('- 20.000đ')).toBeInTheDocument()
    expect(screen.getAllByText('40.000đ').length).toBeGreaterThan(0)
  })
})
