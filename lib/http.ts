import type { ApiEnvelope as ContractEnvelope } from '@/lib/api'

/** 统一响应体：字段名由契约派生；构造错误体时 `data` 只占位，故取 `unknown`。 */
export type ApiEnvelope = ContractEnvelope<unknown>

/** 405 的默认错误码：对齐后端 `ErrorCode.METHOD_NOT_ALLOWED`。 */
export const METHOD_NOT_ALLOWED_CODE = 40500

/** 405 的默认文案：对齐后端 `ErrorCode.METHOD_NOT_ALLOWED`。 */
const METHOD_NOT_ALLOWED_MESSAGE = '不支持的请求方法'

/**
 * 构造统一错误体。
 *
 * `code` 由调用方显式给出：mock 端点历史上用 `40000`，真实端点用 `40500`，
 * 复用不能顺带改掉任一侧的可观察行为。
 */
export function errorEnvelope(code: number, message: string): ApiEnvelope {
  return { code, message, data: null }
}

/** 统一 JSON 响应：只落状态码与响应体，不下发任何 `Set-Cookie`。 */
export function jsonResponse(status: number, body: ApiEnvelope): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

/**
 * 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求统一错误体，
 * 所以每个不支持的方法都要显式导出并调用这里，不能依赖框架默认行为。
 */
export function methodNotAllowed(
  message: string = METHOD_NOT_ALLOWED_MESSAGE,
  code: number = METHOD_NOT_ALLOWED_CODE,
): Response {
  return jsonResponse(405, errorEnvelope(code, message))
}
