import { create } from 'zustand'
import { User } from '../types'
import { queryClient } from '../lib/queryClient'

interface AuthState {
  user: User | null
  token: string | null
  setAuth: (user: User, token: string) => void
  logout: () => void
}

/** Không dùng app quá 1 ngày thì bắt đăng nhập lại. Mở app / thao tác thì gia hạn. */
export const SESSION_IDLE_MS = 24 * 60 * 60 * 1000
export const LAST_ACTIVE_KEY = 'smashflow_last_active'
const ACTIVITY_TOUCH_MIN_MS = 30 * 1000

function clearStoredAuth() {
  localStorage.removeItem('smashflow_token')
  localStorage.removeItem('smashflow_user')
  localStorage.removeItem(LAST_ACTIVE_KEY)
}

/** Ghi mốc dùng app gần nhất. Gọi khi đăng nhập, mở lại app, hoặc người dùng thao tác. */
export function touchSessionActivity(now = Date.now()) {
  localStorage.setItem(LAST_ACTIVE_KEY, String(now))
}

function readJwtTimeMs(token: string | null, claim: 'iat' | 'exp'): number | null {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    const value = payload?.[claim]
    return typeof value === 'number' ? value * 1000 : null
  } catch {
    return null
  }
}

/**
 * true khi đã quá 1 ngày kể từ lần dùng gần nhất.
 * Phiên cũ chưa có mốc thì lấy `iat` của JWT: login quá 1 ngày thì bắt đăng nhập lại.
 */
export function isSessionIdle(now = Date.now()): boolean {
  const raw = localStorage.getItem(LAST_ACTIVE_KEY)
  if (raw) {
    const lastActive = Number(raw)
    if (!Number.isFinite(lastActive)) return true
    return now - lastActive > SESSION_IDLE_MS
  }
  const issuedAt = readJwtTimeMs(localStorage.getItem('smashflow_token'), 'iat')
  if (issuedAt == null) return false
  return now - issuedAt > SESSION_IDLE_MS
}

/**
 * Check if a JWT token is expired before initializing state
 */
export function isTokenValid(token: string | null): boolean {
  if (!token) return false
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload.exp) return true
    // If expiration time is in the past (with 5s buffer), token is expired
    return payload.exp * 1000 > Date.now() + 5000
  } catch {
    return false
  }
}

function getInitialState(): { user: User | null; token: string | null } {
  const token = localStorage.getItem('smashflow_token')
  const userStr = localStorage.getItem('smashflow_user')

  if (!token || !userStr || !isTokenValid(token) || isSessionIdle()) {
    clearStoredAuth()
    return { user: null, token: null }
  }

  try {
    const user = JSON.parse(userStr)
    if (!localStorage.getItem(LAST_ACTIVE_KEY)) touchSessionActivity()
    return { user, token }
  } catch {
    clearStoredAuth()
    return { user: null, token: null }
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  ...getInitialState(),
  setAuth: (user, token) => {
    localStorage.setItem('smashflow_user', JSON.stringify(user))
    localStorage.setItem('smashflow_token', token)
    touchSessionActivity()
    set({ user, token })
  },
  logout: () => {
    clearStoredAuth()
    set({ user: null, token: null })
    // Xóa toàn bộ dữ liệu đã tải (máy dùng chung không được thấy dữ liệu của người trước)
    queryClient.clear()
  },
}))

/**
 * Kiểm tra hạn token + idle 1 ngày: mỗi phút và mỗi khi quay lại app (focus / hiện tab).
 * Hết hạn hoặc idle → đăng xuất (xóa cache), các route cần đăng nhập tự chuyển về /login?redirect=…
 * Token bị server thu hồi sớm (đổi mật khẩu, bị xóa…) thì do interceptor 401 trong lib/api.ts xử lý.
 * Polling API không được tính là đang dùng app.
 * @returns hàm dừng theo dõi
 */
export function startTokenExpiryWatcher(intervalMs = 60 * 1000): () => void {
  let lastTouchAt = 0

  const check = () => {
    const { token, logout } = useAuthStore.getState()
    if (token && (!isTokenValid(token) || isSessionIdle())) logout()
  }

  const touchIfActive = () => {
    const { token } = useAuthStore.getState()
    if (!token || isSessionIdle() || !isTokenValid(token)) return
    const now = Date.now()
    if (now - lastTouchAt < ACTIVITY_TOUCH_MIN_MS) return
    lastTouchAt = now
    touchSessionActivity(now)
  }

  const onResume = () => {
    check()
    touchIfActive()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'visible') onResume()
  }
  const onActivity = () => {
    check()
    touchIfActive()
  }

  const timer = window.setInterval(check, intervalMs)
  window.addEventListener('focus', onResume)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pointerdown', onActivity)
  window.addEventListener('keydown', onActivity)
  window.addEventListener('touchstart', onActivity)
  check()
  touchIfActive()
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('focus', onResume)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pointerdown', onActivity)
    window.removeEventListener('keydown', onActivity)
    window.removeEventListener('touchstart', onActivity)
  }
}
