import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { OpsCard } from '@/lib/api'

const { getOpsCardsMock } = vi.hoisted(() => ({ getOpsCardsMock: vi.fn() }))

vi.mock('@/lib/api', () => ({
  getOpsCards: getOpsCardsMock,
}))

import OpsCards from './ops-cards'

const CARD: OpsCard = {
  id: 'spring',
  title: '春日踏青',
  imageUrl: '/ops/ops-card-spring.jpg',
  linkUrl: 'https://example.com/spring',
}

describe('OpsCards', () => {
  beforeEach(() => {
    getOpsCardsMock.mockReset()
  })

  it('取数成功后渲染运营卡片', async () => {
    getOpsCardsMock.mockResolvedValue([CARD])

    render(await OpsCards())

    expect(screen.getByRole('link', { name: '春日踏青（在新标签页打开）' })).toBeInTheDocument()
  })

  it('接口返回空数组时不渲染区块', async () => {
    getOpsCardsMock.mockResolvedValue([])

    await expect(OpsCards()).resolves.toBeNull()
  })

  it('请求失败时静默降级，不抛错', async () => {
    getOpsCardsMock.mockRejectedValue(new Error('后端不可用'))

    await expect(OpsCards()).resolves.toBeNull()
  })
})
