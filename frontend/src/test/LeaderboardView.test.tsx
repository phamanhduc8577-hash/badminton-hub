import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LeaderboardView } from '../views/LeaderboardView'
import { api } from '../lib/api'

vi.mock('../lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

function page(pageIndex: number, total = 90) {
  const size = 30
  const start = pageIndex * size
  const count = Math.min(size, Math.max(0, total - start))
  const entries = Array.from({ length: count }, (_, i) => ({
    id: start + i + 1,
    rank: start + i + 1,
    fullName: `Người ${start + i + 1}`,
    phone: '',
    gender: 'MALE' as const,
    sessionsAttended: 3,
    winCount: 1,
    lossCount: 1,
    winRate: 50,
    eloScore: 0,
    avatarUrl: '/duck-mascot.png',
  }))
  return { entries, me: null, page: pageIndex, size, total, hasMore: start + count < total }
}

function renderBoard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <LeaderboardView />
    </QueryClientProvider>,
  )
}

describe('LeaderboardView pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(api.get as ReturnType<typeof vi.fn>).mockImplementation(async (_url: string, config?: { params?: { page?: number } }) => {
      return { data: page(config?.params?.page ?? 0) }
    })
  })

  it('requests the next page instead of appending rows', async () => {
    renderBoard()

    expect(await screen.findByText('Người 1')).toBeInTheDocument()
    expect(screen.queryByText(/Xem thêm/)).not.toBeInTheDocument()
    expect(screen.getByText('1–30')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '2' }))

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/leaderboards/attendance', {
        params: { page: 1, size: 30 },
      })
    })
    expect(await screen.findByText('Người 31')).toBeInTheDocument()
    expect(screen.queryByText('Người 1')).not.toBeInTheDocument()
  })

  it('collapses page numbers when there are many pages', async () => {
    ;(api.get as ReturnType<typeof vi.fn>).mockImplementation(async (_url: string, config?: { params?: { page?: number } }) => {
      return { data: page(config?.params?.page ?? 0, 300) }
    })
    renderBoard()

    expect(await screen.findByRole('navigation', { name: 'Phân trang bảng xếp hạng' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '5' })).not.toBeInTheDocument()
    expect(screen.getByText('…')).toBeInTheDocument()
  })
})
