import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getHealth } from '../../lib/api'
import HealthPage from './page'

vi.mock('../../lib/api', () => ({
  getHealth: vi.fn(),
}))

vi.mock('../actions', () => ({
  retryHealth: vi.fn(async () => {}),
}))

const mockedGetHealth = vi.mocked(getHealth)

describe('健康检查诊断页 /health', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('后端可达时渲染服务状态与应用名', async () => {
    mockedGetHealth.mockResolvedValue({ status: 'UP', app: 'learn-app-backend', version: '0.0.1' })

    render(await HealthPage())

    expect(screen.getByText('UP')).toBeInTheDocument()
    expect(screen.getByText(/learn-app-backend/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新检查' })).toBeEnabled()
  })

  it('后端不可达时渲染不可达提示与重试按钮', async () => {
    mockedGetHealth.mockRejectedValue(new Error('无法连接到后端服务'))

    render(await HealthPage())

    expect(screen.getByRole('alert')).toHaveTextContent('后端不可达')
    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重新检查' })).toBeEnabled()
  })
})
