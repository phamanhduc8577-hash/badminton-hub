import { render, screen } from '@testing-library/react'
import { RewardMark } from './RewardMark'

const marks = (type: string, sealed = false) => {
  const view = render(<RewardMark type={type} isReached sealed={sealed} />)
  return view.container.querySelectorAll('[data-mark]')
}

test('hộp đóng không lộ món bên trong', () => {
  const nodes = marks('REVIVE', true)
  expect([...nodes].map((n) => n.getAttribute('data-mark'))).toEqual(['box'])
})

test('mở Revive hiện đúng số chai', () => {
  expect(marks('REVIVE')).toHaveLength(1)
  expect(marks('REVIVE_2')).toHaveLength(2)
  expect(marks('REVIVE_3')).toHaveLength(3)
  expect(marks('REVIVE')[0].getAttribute('data-mark')).toBe('bottle')
})

test('mở quấn cán hiện đúng số cuộn', () => {
  expect(marks('GRIP_1')).toHaveLength(1)
  expect(marks('GRIP_2')).toHaveLength(2)
  expect(marks('GRIP_3')).toHaveLength(3)
  expect(marks('GRIP_1')[0].getAttribute('data-mark')).toBe('grip')
})

test('mở vớ hiện một đôi', () => {
  const nodes = marks('YONEX_SOCKS')
  expect(nodes).toHaveLength(1)
  expect(nodes[0].getAttribute('data-mark')).toBe('socks')
})

test('mở voucher hiện tấm vé và phần trăm', () => {
  render(<RewardMark type="DISCOUNT_15" isReached />)
  expect(screen.getByText('15%')).toBeInTheDocument()
  expect(document.querySelector('[data-mark="voucher"]')).toBeTruthy()
})
