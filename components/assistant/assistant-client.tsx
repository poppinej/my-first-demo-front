'use client'

import { ArrowLeft, Send } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/** 本地消息（仅存于组件 state，无持久化）。 */
export interface ChatMessage {
  /** 消息唯一标识 */
  id: string
  /** 角色：用户或助手 */
  role: 'user' | 'assistant'
  /** 消息内容，1–500 字符 */
  content: string
  /** 生成时间（Unix ms） */
  createdAt: number
}

/** 对话输入上限 */
export const MAX_INPUT_LENGTH = 500

/** 输入框自适应高度上限（约 6 行） */
export const MAX_INPUT_HEIGHT = 144

/** 固定占位应答（不模拟任何真实语义） */
export const PLACEHOLDER_REPLY = '（AI 回复能力即将上线）'

export interface AssistantClientProps {
  /** 占位应答文案；缺省使用 PLACEHOLDER_REPLY */
  placeholderReply?: string
}

/**
 * `/assistant` 对话界面：消息区自适应、输入区贴底。
 *
 * 纯前端本地状态，发送后立即追加用户消息与占位应答，零网络请求。
 * 会话门禁在服务端页面完成，本组件不参与鉴权。
 */
export function AssistantClient({ placeholderReply = PLACEHOLDER_REPLY }: AssistantClientProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const sequence = useRef(0)

  useEffect(() => {
    if (messages.length === 0) {
      return
    }
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_INPUT_HEIGHT)}px`
  }, [draft])

  function createMessage(role: ChatMessage['role'], content: string): ChatMessage {
    sequence.current += 1
    return { id: `${role}-${sequence.current}`, role, content, createdAt: Date.now() }
  }

  function send() {
    const trimmed = draft.trim()
    if (!trimmed) {
      return
    }
    setMessages((current) => [
      ...current,
      createMessage('user', trimmed),
      createMessage('assistant', placeholderReply),
    ])
    setDraft('')
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    send()
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col bg-background">
      <header className="border-b px-4 py-4">
        <Link
          href="/"
          aria-label="返回首页"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          返回首页
        </Link>
        <h1 className="mt-2 text-lg font-semibold">AI 助手</h1>
        <p className="mt-1 text-sm text-muted-foreground">本地占位对话，零网络请求</p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div
          role="log"
          aria-live="polite"
          aria-label="对话消息"
          className="mx-auto flex w-full max-w-3xl flex-col gap-3"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              <p
                className={cn(
                  'max-w-[80%] rounded-2xl px-4 py-2 text-sm break-words whitespace-pre-wrap',
                  message.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground',
                )}
              >
                {message.content}
              </p>
            </div>
          ))}
        </div>
        <div ref={endRef} />
      </div>

      <footer className="border-t px-4 py-3">
        <form
          aria-label="发送消息"
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-3xl items-end gap-2"
        >
          <Textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_INPUT_LENGTH}
            aria-label="输入消息"
            placeholder="输入一条消息…"
            className="max-h-36"
          />
          <Button type="submit">
            <Send aria-hidden />
            发送
          </Button>
        </form>
      </footer>
    </div>
  )
}
