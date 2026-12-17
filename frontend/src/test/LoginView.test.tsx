import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LoginView } from '../views/LoginView'
import { useAuthStore } from '../store/useAuthStore'
import { ToastProvider } from '../components/ToastProvider'

// Mock react-router-dom navigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>{children}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('LoginView - Auth & Redirect Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().logout()
  })

  it('renders login form when user is NOT authenticated', () => {
    const Wrapper = createWrapper()
    render(<LoginView />, { wrapper: Wrapper })

    expect(screen.getByText(/Đăng nhập hệ thống/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Nhập số điện thoại của bạn/i)).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('redirects to home (/) when user is already logged in with token', () => {
    useAuthStore.getState().setAuth(
      {
        id: 'user-1',
        fullName: 'Test User',
        phone: '0912345678',
        role: 'MEMBER',
      } as any,
      'valid-token'
    )

    const Wrapper = createWrapper()
    render(<LoginView />, { wrapper: Wrapper })

    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('navigates to forgot password and allows entering OTP to reset password', () => {
    const Wrapper = createWrapper()
    render(<LoginView />, { wrapper: Wrapper })

    // Click "Quên mật khẩu?"
    const forgotBtn = screen.getByText(/Quên mật khẩu\?/i)
    fireEvent.click(forgotBtn)

    expect(screen.getByText(/Khôi phục mật khẩu/i)).toBeInTheDocument()
    expect(screen.getByText(/Đã có mã OTP từ Host\? Nhập mã ngay/i)).toBeInTheDocument()

    // Click "Đã có mã OTP từ Host? Nhập mã ngay"
    const enterOtpBtn = screen.getByText(/Đã có mã OTP từ Host\? Nhập mã ngay/i)
    fireEvent.click(enterOtpBtn)

    expect(screen.getByRole('heading', { name: 'Đặt lại mật khẩu' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('123456')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Tối thiểu 6 ký tự/i)).toBeInTheDocument()
    expect(screen.getByText(/Xác nhận đặt lại mật khẩu/i)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/Quay lại/i))
    expect(screen.getByRole('heading', { name: 'Khôi phục mật khẩu' })).toBeInTheDocument()
    fireEvent.click(screen.getByText(/Quay lại/i))
    expect(screen.getByRole('heading', { name: 'Đăng nhập hệ thống' })).toBeInTheDocument()
  })

  it('keeps the blurred hero up until the sharp photo has decoded', async () => {
    HTMLImageElement.prototype.decode = () => Promise.resolve()
    const Wrapper = createWrapper()
    render(<LoginView />, { wrapper: Wrapper })

    const card = screen.getByTitle(/Bấm vào ảnh để chuyển đổi/i)
    const photo = card.querySelector('img[alt="CLB Làng Địa Ngục"]') as HTMLImageElement
    const mosaic = card.querySelector('canvas')?.parentElement

    expect(photo.className).toContain('opacity-0')
    expect(mosaic).toBeTruthy()

    fireEvent.click(card)
    expect(photo.className).toContain('opacity-0')

    fireEvent.load(photo)
    await waitFor(() => expect(photo.className).toContain('opacity-100'))
    expect(mosaic?.isConnected).toBe(true)

    fireEvent.click(card)
    expect(photo.className).toContain('opacity-0')
    expect(card.querySelector('canvas')).toBeTruthy()
  })
})
