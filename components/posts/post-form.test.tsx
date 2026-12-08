import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('@/lib/posts-client', () => ({
  createPost: mocks.createPost,
  updatePost: mocks.updatePost,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}))

// 编辑器是 `next/dynamic` 载入的第三方组件，表单测试只需要一个可输入正文的替身。
vi.mock('./markdown-editor', () => ({
  default: ({
    id,
    label,
    value,
    onChange,
    describedBy,
    invalid,
  }: {
    id: string
    label: string
    value: string
    onChange: (value: string) => void
    describedBy?: string
    invalid?: boolean
  }) => (
    <textarea
      id={id}
      aria-label={label}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}))

import type { PostSnapshot } from '@/lib/post-form'

import PostForm from './post-form'

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function fillRequired(): void {
  fireEvent.change(screen.getByLabelText('标题'), { target: { value: '北京三日' } })
  fireEvent.change(screen.getByLabelText('正文'), { target: { value: '第一天去了故宫。' } })
}

describe('PostForm 创建模式', () => {
  beforeEach(() => {
    mocks.createPost.mockReset()
    mocks.updatePost.mockReset()
    mocks.push.mockReset()
    mocks.refresh.mockReset()
  })

  it('本地校验不通过时不发请求，并就地提示字段错误', async () => {
    render(<PostForm />)

    fireEvent.click(screen.getByRole('button', { name: '存草稿' }))

    expect(await screen.findByText('标题不能为空')).toBeInTheDocument()
    expect(screen.getByLabelText('标题')).toHaveAttribute('aria-invalid', 'true')
    expect(mocks.createPost).not.toHaveBeenCalled()
  })

  it('后端字段级失败落到对应输入项', async () => {
    mocks.createPost.mockResolvedValue(
      jsonResponse(
        {
          code: 40000,
          message: '参数校验失败',
          data: { fields: [{ field: 'content', message: '正文不超过 50000 字符' }] },
        },
        400,
      ),
    )

    render(<PostForm />)
    fillRequired()

    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    expect(await screen.findByText('正文不超过 50000 字符')).toBeInTheDocument()
    expect(screen.getByLabelText('正文')).toHaveAttribute('aria-invalid', 'true')
  })

  it('提交中禁用两个按钮并标注忙碌状态，重复点击只发一次请求', async () => {
    mocks.createPost.mockReturnValue(new Promise<Response>(() => {}))

    render(<PostForm />)
    fillRequired()

    fireEvent.click(screen.getByRole('button', { name: '存草稿' }))

    await waitFor(() => expect(screen.getByRole('button', { name: '存草稿' })).toBeDisabled())
    expect(screen.getByRole('button', { name: '发布' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('提交中…')

    fireEvent.click(screen.getByRole('button', { name: '存草稿' }))

    expect(mocks.createPost).toHaveBeenCalledTimes(1)
  })

  it('「存草稿」以 draft 提交，「发布」以 published 提交', async () => {
    mocks.createPost.mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: {} }, 200))

    render(<PostForm />)
    fillRequired()

    fireEvent.click(screen.getByRole('button', { name: '存草稿' }))

    await waitFor(() =>
      expect(mocks.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ title: '北京三日', status: 'draft' }),
      ),
    )

    mocks.createPost.mockClear()

    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() =>
      expect(mocks.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'published' }),
      ),
    )
  })

  it('创建成功后跳转到新帖详情页', async () => {
    mocks.createPost.mockResolvedValue(
      jsonResponse({ code: 0, message: 'ok', data: { id: '42' } }, 200),
    )

    render(<PostForm />)
    fillRequired()

    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/posts/42'))
  })

  it('服务不可用时展示提示且不清空已填内容', async () => {
    mocks.createPost.mockResolvedValue(
      jsonResponse({ code: 50200, message: '服务暂时不可用，请稍后再试', data: null }, 502),
    )

    render(<PostForm />)
    fillRequired()

    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('服务暂时不可用')
    expect(screen.getByLabelText('标题')).toHaveValue('北京三日')
    expect(screen.getByLabelText('正文')).toHaveValue('第一天去了故宫。')
  })
})

const ORIGINAL: PostSnapshot = {
  title: '北京三日',
  content: '第一天去了故宫。',
  coverImage: 'https://example.com/cover.jpg',
  tags: ['city-walk'],
  status: 'draft',
}

describe('PostForm 编辑模式', () => {
  beforeEach(() => {
    mocks.createPost.mockReset()
    mocks.updatePost.mockReset()
    mocks.push.mockReset()
    mocks.refresh.mockReset()
    mocks.updatePost.mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: {} }, 200))
  })

  it('预填现有内容，保存时只提交改动项并走 PATCH', async () => {
    render(<PostForm postId="42" initial={ORIGINAL} />)

    expect(screen.getByLabelText('标题')).toHaveValue('北京三日')
    expect(screen.getByLabelText('正文')).toHaveValue('第一天去了故宫。')
    expect(screen.getByLabelText('封面图地址')).toHaveValue('https://example.com/cover.jpg')
    expect(screen.getByText('#city-walk')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('标题'), { target: { value: '北京四日' } })
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    await waitFor(() => expect(mocks.updatePost).toHaveBeenCalledWith('42', { title: '北京四日' }))
    expect(mocks.createPost).not.toHaveBeenCalled()
  })

  it('清空封面与标签后提交 null 与空数组', async () => {
    render(<PostForm postId="42" initial={ORIGINAL} />)

    fireEvent.change(screen.getByLabelText('封面图地址'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: '移除标签 city-walk' }))
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    await waitFor(() =>
      expect(mocks.updatePost).toHaveBeenCalledWith('42', { coverImage: null, tags: [] }),
    )
  })

  it('草稿点「发布」时只提交状态变更', async () => {
    render(<PostForm postId="42" initial={ORIGINAL} />)

    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() =>
      expect(mocks.updatePost).toHaveBeenCalledWith('42', { status: 'published' }),
    )
  })

  it('已发布帖可撤回为草稿', async () => {
    render(<PostForm postId="42" initial={{ ...ORIGINAL, status: 'published' }} />)

    fireEvent.click(screen.getByRole('button', { name: '撤回为草稿' }))

    await waitFor(() => expect(mocks.updatePost).toHaveBeenCalledWith('42', { status: 'draft' }))
  })

  it('没有改动时不发请求，并就地提示', async () => {
    render(<PostForm postId="42" initial={ORIGINAL} />)

    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    expect(await screen.findByText('没有需要保存的改动')).toBeInTheDocument()
    expect(mocks.updatePost).not.toHaveBeenCalled()
  })

  it('保存成功后跳转到该帖详情页', async () => {
    render(<PostForm postId="42" initial={ORIGINAL} />)

    fireEvent.change(screen.getByLabelText('标题'), { target: { value: '北京四日' } })
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/posts/42'))
  })
})
