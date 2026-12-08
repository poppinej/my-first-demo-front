import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import MarkdownEditor from './markdown-editor'

/** 可访问名称的回退顺序与浏览器一致：aria-label → title → 文本内容。 */
function accessibleName(element: Element): string {
  return (
    element.getAttribute('aria-label') ??
    element.getAttribute('title') ??
    element.textContent ??
    ''
  ).trim()
}

async function renderEditor(value: string) {
  const view = render(
    <MarkdownEditor id="content" label="正文" value={value} onChange={() => undefined} />,
  )

  // 编辑器经 next/dynamic 异步载入，等正文输入框出现再断言。
  await screen.findByRole('textbox', { name: '正文' })

  return view
}

describe('MarkdownEditor', () => {
  it('正文输入框可访问且可由外部标注', async () => {
    const { container } = await renderEditor('')

    const textarea = screen.getByRole('textbox', { name: '正文' })
    expect(textarea).toHaveAttribute('id', 'content')
    expect(container.querySelector('.w-md-editor-toolbar')).not.toBeNull()
  })

  it('工具栏内每个按钮都有可访问名称', async () => {
    const { container } = await renderEditor('')

    const buttons = container.querySelectorAll('.w-md-editor-toolbar button')
    expect(buttons.length).toBeGreaterThan(0)

    for (const button of buttons) {
      expect(accessibleName(button)).not.toBe('')
    }
  })

  it('预览把内联 HTML 当文本呈现，不产生脚本或事件属性', async () => {
    const { container } = await renderEditor(
      '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>',
    )

    const preview = container.querySelector('.w-md-editor-preview')
    expect(preview).not.toBeNull()

    await waitFor(() => {
      expect(preview?.textContent).toContain('<script>alert(1)</script>')
      expect(preview?.textContent).toContain('<img src=x onerror=alert(1)>')
    })

    expect(preview?.querySelector('script')).toBeNull()
    expect(preview?.querySelector('img')).toBeNull()
  })

  it('预览不生成 javascript: 协议的可点击链接', async () => {
    const { container } = await renderEditor('[点我](javascript:alert(1))')

    const preview = container.querySelector('.w-md-editor-preview')

    await waitFor(() => {
      expect(preview?.textContent).toContain('点我')
    })

    expect(preview?.querySelector('a[href^="javascript:"]')).toBeNull()
  })
})

describe('MarkdownEditor 变更回调', () => {
  it('输入时把最新正文交给调用方', async () => {
    const onChange = vi.fn()
    render(<MarkdownEditor id="content" label="正文" value="" onChange={onChange} />)

    const textarea = await screen.findByRole('textbox', { name: '正文' })
    textarea.focus()

    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(textarea, { target: { value: '## 标题' } })

    expect(onChange).toHaveBeenCalledWith('## 标题')
  })
})
