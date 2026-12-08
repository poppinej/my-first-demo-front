import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import MarkdownContent from './markdown-content'

describe('MarkdownContent', () => {
  it('按语义渲染标题、列表、代码块、链接与图片', () => {
    const { container } = render(
      <MarkdownContent
        content={[
          '## 北京三日',
          '',
          '- 第一天',
          '- 第二天',
          '',
          '```sh',
          'echo hi',
          '```',
          '',
          '[攻略](https://example.com/plan)',
          '',
          '![故宫](https://example.com/gugong.jpg)',
        ].join('\n')}
      />,
    )

    expect(container.querySelector('h2')?.textContent).toBe('北京三日')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.querySelector('pre code')?.textContent).toContain('echo hi')
    expect(container.querySelector('a[href="https://example.com/plan"]')).not.toBeNull()
    expect(container.querySelector('img[alt="故宫"]')).toHaveAttribute(
      'src',
      'https://example.com/gugong.jpg',
    )
  })

  it('内联 HTML 按文本呈现，不产生脚本或事件属性', () => {
    const { container } = render(
      <MarkdownContent content={'<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>'} />,
    )

    expect(container.textContent).toContain('<script>alert(1)</script>')
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it('危险协议的链接不保留可点击地址', () => {
    const { container } = render(<MarkdownContent content="[点我](javascript:alert(1))" />)

    expect(container.textContent).toContain('点我')
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull()
  })

  it('常规 https 链接与锚点保持可用', () => {
    const { container } = render(
      <MarkdownContent content={'[官网](https://example.com)\n\n[回顶部](#top)'} />,
    )

    expect(container.querySelector('a[href="https://example.com"]')).not.toBeNull()
    expect(container.querySelector('a[href="#top"]')).not.toBeNull()
  })
})
