import { describe, expect, it } from 'vitest'
import { avatarObjectName } from '../lib/storage'

describe('avatarObjectName', () => {
  it('không đưa số điện thoại vào tên file', () => {
    const name = avatarObjectName('0912345678')
    expect(name.startsWith('avatar_member_')).toBe(true)
    expect(name.includes('0912345678')).toBe(false)
    expect(name.endsWith('.jpg')).toBe(true)
  })

  it('giữ id người dùng trong tên file', () => {
    const name = avatarObjectName('user_7')
    expect(name.startsWith('avatar_user_7_')).toBe(true)
  })
})
