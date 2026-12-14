import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ saveProfile: vi.fn() }))

vi.mock('@/lib/profile-client', () => ({ saveProfile: mocks.saveProfile }))

import { ProfileForm } from './profile-form'

const INITIAL = {
  nickname: '山野旅人',
  avatarUrl: 'https://cdn.example.com/a.png',
  bio: '走走停停',
  interests: ['food'],
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

function renderForm(overrides: Partial<typeof INITIAL> = {}, fallbackName = '用户012345') {
  return render(<ProfileForm initial={{ ...INITIAL, ...overrides }} fallbackName={fallbackName} />)
}

describe('ProfileForm', () => {
  it('回填四项资料并显示昵称与简介计数', () => {
    renderForm()

    expect(screen.getByLabelText('昵称')).toHaveValue('山野旅人')
    expect(screen.getByLabelText('头像地址')).toHaveValue('https://cdn.example.com/a.png')
    expect(screen.getByLabelText('简介')).toHaveValue('走走停停')
    expect(screen.getByRole('button', { name: '美食', pressed: true })).toBeInTheDocument()
    expect(screen.getByText('4 / 32')).toBeInTheDocument()
    expect(screen.getByText('4 / 160')).toBeInTheDocument()
  })

  it('资料全空时昵称以派生名占位，头像显示首字符占位', () => {
    renderForm({ nickname: '', avatarUrl: '', bio: '', interests: [] })

    expect(screen.getByLabelText('昵称')).toHaveAttribute('placeholder', '用户012345')
    expect(screen.getByRole('img', { name: '头像预览' })).toHaveTextContent('用')
    expect(screen.getByText('0 / 32')).toBeInTheDocument()
    expect(screen.getByText('已选 0 / 5')).toBeInTheDocument()
  })

  it('昵称为空时本地校验拦下提交，不发请求', () => {
    renderForm({ nickname: '   ' })

    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    expect(mocks.saveProfile).not.toHaveBeenCalled()
    expect(screen.getByLabelText('昵称')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('昵称不能为空')).toBeInTheDocument()
  })

  it('头像地址不是 https 时本地校验拦下提交', () => {
    renderForm({ avatarUrl: 'http://cdn.example.com/a.png' })

    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    expect(mocks.saveProfile).not.toHaveBeenCalled()
    expect(screen.getByText('头像地址需以 https:// 开头')).toBeInTheDocument()
  })

  it('提交合法资料时请求体恰含四键，成功后就地提示并覆盖表单值', async () => {
    mocks.saveProfile.mockResolvedValue(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: {
          id: 'user-1',
          email: 'traveler@example.com',
          nickname: '远行者',
          avatarUrl: null,
          bio: null,
          interests: ['food', 'nature'],
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      }),
    )

    renderForm()

    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByRole('status')).toHaveTextContent('资料已保存')
    expect(mocks.saveProfile).toHaveBeenCalledWith({
      nickname: '山野旅人',
      avatarUrl: 'https://cdn.example.com/a.png',
      bio: '走走停停',
      interests: ['food'],
    })
    expect(screen.getByLabelText('昵称')).toHaveValue('远行者')
    expect(screen.getByLabelText('头像地址')).toHaveValue('')
    expect(screen.getByRole('button', { name: '美食', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '自然', pressed: true })).toBeInTheDocument()
  })

  it('修改任一字段后成功提示消失', async () => {
    mocks.saveProfile.mockResolvedValue(
      jsonResponse({ code: 0, message: 'ok', data: { ...INITIAL } }),
    )

    renderForm()

    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    expect(await screen.findByRole('status')).toHaveTextContent('资料已保存')

    fireEvent.change(screen.getByLabelText('昵称'), { target: { value: '远行者' } })

    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('提交期间按钮禁用并显示进行中文案，重复点击只发一次请求', async () => {
    let resolveRequest: (response: Response) => void = () => {}
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveRequest = resolve
    })

    mocks.saveProfile.mockReturnValue(pendingResponse)

    renderForm()

    const save = screen.getByRole('button', { name: '保存' })

    fireEvent.click(save)
    fireEvent.click(save)

    expect(mocks.saveProfile).toHaveBeenCalledTimes(1)

    const saving = screen.getByRole('button', { name: '保存中…' })

    expect(saving).toBeDisabled()
    expect(saving).toHaveAttribute('aria-busy', 'true')

    resolveRequest(jsonResponse({ code: 0, message: 'ok', data: { ...INITIAL } }))

    await waitFor(() => expect(screen.getByRole('button', { name: '保存' })).toBeEnabled())
  })

  it('服务端字段错误按字段呈现，其他输入不回滚', async () => {
    mocks.saveProfile.mockResolvedValue(
      jsonResponse(
        {
          code: 40000,
          message: '提交的资料有误',
          data: {
            fields: [
              { field: 'nickname', message: '昵称已被占用（示例服务端文案）' },
              { field: 'bio', message: '简介包含敏感内容' },
            ],
          },
        },
        400,
      ),
    )

    renderForm()

    fireEvent.change(screen.getByLabelText('头像地址'), {
      target: { value: 'https://cdn.example.com/b.png' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByText('昵称已被占用（示例服务端文案）')).toBeInTheDocument()
    expect(screen.getByText('简介包含敏感内容')).toBeInTheDocument()
    expect(screen.getByLabelText('昵称')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('简介')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('头像地址')).toHaveValue('https://cdn.example.com/b.png')
    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('保存时 401 就地提示会话失效并提供登录链接，输入保留', async () => {
    mocks.saveProfile.mockResolvedValue(
      jsonResponse({ code: 40100, message: '未登录', data: null }, 401),
    )

    renderForm()

    fireEvent.change(screen.getByLabelText('昵称'), { target: { value: '远行者' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent('登录状态已失效，请重新登录')
    expect(screen.getByRole('link', { name: '重新登录' })).toHaveAttribute(
      'href',
      '/login?next=%2Fme',
    )
    expect(screen.getByLabelText('昵称')).toHaveValue('远行者')
  })

  it('保存网络失败时就地提示并保留输入，可再次提交', async () => {
    mocks.saveProfile.mockRejectedValue(new TypeError('fetch failed'))

    renderForm()

    fireEvent.change(screen.getByLabelText('昵称'), { target: { value: '远行者' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('保存失败，请检查网络后重试')
    expect(screen.getByLabelText('昵称')).toHaveValue('远行者')
    expect(screen.getByRole('button', { name: '保存' })).toBeEnabled()
  })
})
