'use client'

import { ArrowLeft, MessageSquarePlus, Send } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import MarkdownContent from '@/components/posts/markdown-content'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { AssistantConversation, AssistantStreamEvent } from '@/lib/api'
import { sendAssistantChat } from '@/lib/assistant'
import { cn } from '@/lib/utils'

/** 界面消息（历史消息与本地临时消息共用）。 */
export interface ChatMessage {
  /** 消息唯一标识 */
  id: string
  /** 角色：用户或助手 */
  role: 'user' | 'assistant'
  /** 消息内容 */
  content: string
}

/** 对话输入上限 */
export const MAX_INPUT_LENGTH = 500

/** 输入框自适应高度上限（约 6 行） */
export const MAX_INPUT_HEIGHT = 144

/** 历史消息加载失败提示。 */
const HISTORY_LOAD_FAILED_MESSAGE = '历史对话加载失败，你可以直接开始新的对话。'

/** 未归类错误的兜底文案。 */
const FALLBACK_SEND_ERROR_MESSAGE = '发送失败，请稍后再试'

export interface AssistantClientProps {
  /** 服务端读取到的最近会话；无历史时为 null */
  initialConversation: AssistantConversation | null
  /** 服务端读取最近会话是否失败 */
  historyLoadFailed?: boolean
}

/** 契约消息 → 界面消息：角色只区分用户与助手。 */
function toChatMessages(conversation: AssistantConversation | null): ChatMessage[] {
  if (!conversation) {
    return []
  }

  return conversation.messages.map((message) => ({
    id: message.id,
    role: message.role === 'user' ? 'user' : 'assistant',
    content: message.content,
  }))
}

/** 从异常里取可展示文案：只信任归一化后的 `ApiError` 文案。 */
function readableErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'ApiError' && error.message) {
    return error.message
  }

  return FALLBACK_SEND_ERROR_MESSAGE
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/**
 * `/assistant` 对话界面：服务端恢复最近会话，客户端负责流式发送与渲染。
 *
 * 发送时先乐观追加用户消息与助手占位，再按 SSE 事件逐帧更新；
 * 生成期间禁止重复发送与新对话；失败时保留已收到的部分文本并展示可读提示。
 */
export function AssistantClient({
  initialConversation,
  historyLoadFailed = false,
}: AssistantClientProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => toChatMessages(initialConversation))
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversation?.id ?? null,
  )
  const [draft, setDraft] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [historyFailed, setHistoryFailed] = useState(historyLoadFailed)

  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const sequence = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (messages.length === 0) {
      return
    }
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_INPUT_HEIGHT)}px`
  }, [draft])

  // 卸载时中止在途请求：浏览器断开后同源路由会继续取消上游流。
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  function nextMessageId(role: ChatMessage['role']): string {
    sequence.current += 1

    return `local-${role}-${sequence.current}`
  }

  function updateAssistantMessage(id: string, updater: (message: ChatMessage) => ChatMessage) {
    setMessages((current) =>
      current.map((message) => (message.id === id ? updater(message) : message)),
    )
  }

  async function send() {
    const trimmed = draft.trim()

    if (!trimmed || isStreaming) {
      return
    }

    const userId = nextMessageId('user')
    const assistantId = nextMessageId('assistant')
    const controller = new AbortController()
    abortRef.current = controller
    let failed = false

    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', content: trimmed },
      { id: assistantId, role: 'assistant', content: '' },
    ])
    setDraft('')
    setErrorMessage(null)
    setIsStreaming(true)

    function handleEvent(event: AssistantStreamEvent) {
      if (controller.signal.aborted) {
        return
      }

      switch (event.type) {
        case 'meta':
          setConversationId(event.conversationId)
          break
        case 'delta':
          updateAssistantMessage(assistantId, (message) => ({
            ...message,
            content: message.content + event.content,
          }))
          break
        case 'done':
          setConversationId(event.conversationId)
          updateAssistantMessage(assistantId, (message) => ({ ...message, id: event.messageId }))
          break
        case 'error':
          failed = true
          setErrorMessage(event.message.trim() || FALLBACK_SEND_ERROR_MESSAGE)
          break
      }
    }

    try {
      await sendAssistantChat(
        { conversationId, content: trimmed, signal: controller.signal },
        handleEvent,
      )
    } catch (error) {
      if (!controller.signal.aborted && !isAbortError(error)) {
        failed = true
        setErrorMessage(readableErrorMessage(error))
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setIsStreaming(false)
      }

      if (failed) {
        // 失败时若助手占位仍为空则移除；已有部分文本保留。
        setMessages((current) =>
          current.filter(
            (message) => !(message.id === assistantId && message.content.length === 0),
          ),
        )
      }
    }
  }

  function startNewConversation() {
    if (isStreaming) {
      return
    }

    abortRef.current?.abort()
    abortRef.current = null
    setMessages([])
    setConversationId(null)
    setErrorMessage(null)
    setHistoryFailed(false)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    if (isStreaming) {
      return
    }
    void send()
  }

  const showEmptyState = messages.length === 0 && !errorMessage && !historyFailed

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col bg-background">
      <header className="border-b px-4 py-4">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href="/"
              aria-label="返回首页"
              className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <ArrowLeft aria-hidden className="size-4" />
              返回首页
            </Link>
            <h1 className="mt-2 text-lg font-semibold">AI 助手</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              由 AI 提供旅行建议，回复会随生成逐步显示。
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startNewConversation}
            disabled={isStreaming}
            className="mt-1"
          >
            <MessageSquarePlus aria-hidden />
            新对话
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div
          role="log"
          aria-live="polite"
          aria-label="对话消息"
          className="mx-auto flex w-full max-w-3xl flex-col gap-3"
        >
          {historyFailed ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {HISTORY_LOAD_FAILED_MESSAGE}
            </p>
          ) : null}

          {showEmptyState ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              还没有对话，告诉我你想去哪里旅行吧
            </p>
          ) : null}

          {messages.map((message) => (
            <div
              key={message.id}
              className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              {message.role === 'user' ? (
                <p className="max-w-[80%] rounded-2xl bg-primary px-4 py-2 text-sm break-words whitespace-pre-wrap text-primary-foreground">
                  {message.content}
                </p>
              ) : (
                <div className="max-w-[80%] rounded-2xl bg-muted px-4 py-2 text-sm break-words text-foreground">
                  {message.content ? (
                    <MarkdownContent content={message.content} className="text-sm" />
                  ) : (
                    <p className="text-muted-foreground">正在生成…</p>
                  )}
                </div>
              )}
            </div>
          ))}

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage}
            </p>
          ) : null}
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
          <Button type="submit" disabled={isStreaming}>
            <Send aria-hidden />
            发送
          </Button>
        </form>
      </footer>
    </div>
  )
}
