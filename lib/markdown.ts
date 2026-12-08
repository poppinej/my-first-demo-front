import type { Root } from 'mdast'
import type { Plugin } from 'unified'

/** mdast 节点的最小形状：只用到 `type` / `value` / `children`。 */
interface MarkdownNode {
  type: string
  value?: string
  children?: MarkdownNode[]
}

/** 这些容器里的直接子节点只能是块级节点，纯文本需要包一层段落。 */
const BLOCK_CONTAINERS = new Set(['root', 'blockquote', 'listItem', 'tableCell'])

/**
 * 把内联 HTML 改写成纯文本。
 *
 * `@uiw/react-markdown-preview` 默认会丢弃 HTML 节点，正文里的 `<script>` 会整段消失；
 * 规格要求「按文本呈现」，因此在 markdown 阶段就把 `html` 节点改成 `text` 节点，
 * 由 React 转义后原样显示，同时不引入 `rehype-raw`，不给脚本与事件属性任何机会。
 */
export const escapeRawHtml: Plugin<[], Root> = () => (tree) => {
  transformChildren(tree as unknown as MarkdownNode)
}

function transformChildren(parent: MarkdownNode): void {
  if (!parent.children) {
    return
  }

  parent.children = parent.children.map((child) => {
    if (child.type === 'html' && typeof child.value === 'string') {
      const text: MarkdownNode = { type: 'text', value: child.value }

      return BLOCK_CONTAINERS.has(parent.type) ? { type: 'paragraph', children: [text] } : text
    }

    transformChildren(child)

    return child
  })
}

/** 链接与图片允许的协议：无协议即相对地址或锚点，一律放行。 */
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/**
 * URL 白名单。
 *
 * `@uiw/react-markdown-preview` 的默认变换是恒等函数（`url => url`），
 * 不像 react-markdown 默认那样拦掉危险协议，因此必须显式传入。
 */
export function safeUrlTransform(url: string): string {
  const trimmed = url.trim()
  const protocol = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)

  if (!protocol) {
    return trimmed
  }

  return ALLOWED_PROTOCOLS.has(`${protocol[1].toLowerCase()}:`) ? trimmed : ''
}
