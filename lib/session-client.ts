/** 续期端点：与 Route Handler 的同源路径一致。 */
const REFRESH_PATH = '/api/auth/refresh'

/** `sessionFetch` 的额外选项：`refreshOn401` 只控制是否尝试续期。 */
export interface SessionFetchInit extends RequestInit {
  /** 默认 `true`；登录、注册、验证码与登出等写操作必须传 `false`。 */
  refreshOn401?: boolean
}

/**
 * 进行中的续期请求。
 *
 * 只共享「同一时刻进行中」的请求：完成即置空，失败不缓存。缓存结果会让后续
 * 独立 401 复用已经过期的凭证代次，而续期本身是轮换语义，旧 refresh 重放会
 * 撤销整条链。
 */
let refreshing: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  try {
    const response = await fetch(REFRESH_PATH, { method: 'POST' })

    return response.ok
  } catch {
    return false
  }
}

function refreshOnce(): Promise<boolean> {
  if (!refreshing) {
    refreshing = refreshSession().finally(() => {
      refreshing = null
    })
  }

  return refreshing
}

/**
 * 浏览器侧会话请求入口：遇 401 时先续期，成功后重放原请求恰好一次。
 *
 * 续期失败或 `refreshOn401: false` 时原样返回首个响应，交由调用方按未登录处理。
 * 重放不再判断状态码：连续 401 不能形成循环，续期后仍是 401 说明凭证代次已失效。
 */
export async function sessionFetch(
  input: RequestInfo | URL,
  init: SessionFetchInit = {},
): Promise<Response> {
  const { refreshOn401 = true, ...requestInit } = init
  const response = await fetch(input, requestInit)

  if (response.status !== 401 || !refreshOn401) {
    return response
  }

  const refreshed = await refreshOnce()

  if (!refreshed) {
    return response
  }

  return fetch(input, requestInit)
}
