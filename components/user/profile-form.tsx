'use client'

import Link from 'next/link'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Avatar } from '@/components/user/avatar'
import { InterestPicker } from '@/components/user/interest-picker'
import { saveProfile } from '@/lib/profile-client'
import {
  BIO_MAX,
  NICKNAME_MAX,
  NICKNAME_MIN,
  PROFILE_NETWORK_ERROR_MESSAGE,
  codePointLength,
  normalizeProfileFailure,
  readProfileValues,
  toProfilePayload,
  validateProfile,
  type ProfileFailure,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from '@/lib/profile-form'

const AVATAR_URL_ID = 'profile-avatar-url'
const AVATAR_HINT_ID = 'profile-avatar-url-hint'
const AVATAR_ERROR_ID = 'profile-avatar-url-error'
const NICKNAME_ID = 'profile-nickname'
const NICKNAME_HINT_ID = 'profile-nickname-hint'
const NICKNAME_COUNT_ID = 'profile-nickname-count'
const NICKNAME_ERROR_ID = 'profile-nickname-error'
const BIO_ID = 'profile-bio'
const BIO_HINT_ID = 'profile-bio-hint'
const BIO_COUNT_ID = 'profile-bio-count'
const BIO_ERROR_ID = 'profile-bio-error'
const INTERESTS_ID = 'profile-interests'
const INTERESTS_ERROR_ID = 'profile-interests-error'

/** 会话失效时就地提示并给出登录入口，不自动跳转（design §5）。 */
const LOGIN_HREF = '/login?next=%2Fme'

/** 把若干描述 id 拼成 `aria-describedby`：空值剔除，顺序即播报顺序。 */
function describedByIds(...ids: (string | null)[]): string {
  return ids.filter(Boolean).join(' ')
}

export interface ProfileFormProps {
  /** 打开页面时的四项初值（服务端读取后传入）。 */
  initial: ProfileFormValues
  /** 派生名：昵称为空时作 placeholder 与头像首字符。 */
  fallbackName: string
}

/**
 * 个人资料表单：回填、本地校验、全量保存、错误分流与成功提示。
 *
 * 不含取数：初值由页面传入，保存走同源 `PUT /api/me/profile`。
 * 本地校验能在发请求前拦下边界错误；失败按类型分流（字段标红 / 会话失效给登录
 * 链接 / 网络失败提示重试），成功后就地提示并留在本页，不跳转。
 */
export function ProfileForm({ initial, fallbackName }: ProfileFormProps) {
  const [values, setValues] = useState<ProfileFormValues>(initial)
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({})
  const [failure, setFailure] = useState<ProfileFailure | null>(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  const displayName = values.nickname.trim() || fallbackName
  const previewUrl = values.avatarUrl.trim() || null
  // 字段级错误已就地呈现；只有全部未匹配（`fields` 为空）时才需要通用失败块。
  const showFailure =
    failure !== null && (failure.kind !== 'field' || Object.keys(failure.fields).length === 0)

  function update<K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]): void {
    setValues((previous) => ({ ...previous, [key]: value }))
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }))
    setNotice('')
  }

  async function submit(): Promise<void> {
    if (pending) {
      return
    }

    const errors = validateProfile(values)

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setFailure(null)
      setNotice('')

      return
    }

    setPending(true)
    setFieldErrors({})
    setFailure(null)
    setNotice('')

    try {
      const response = await saveProfile(toProfilePayload(values))
      const body = (await response.json().catch(() => null)) as unknown

      if (!response.ok) {
        const next = normalizeProfileFailure(response.status, body)

        setFieldErrors(next.fields)
        setFailure(next)

        return
      }

      const envelope = (body ?? {}) as { code?: unknown; data?: unknown }

      if (envelope.code !== 0) {
        setFailure(normalizeProfileFailure(response.status, body))

        return
      }

      const saved = readProfileValues(envelope.data)

      if (!saved) {
        setFailure({ kind: 'unknown', message: '保存失败，请稍后重试', fields: {} })

        return
      }

      setValues(saved)
      setNotice('资料已保存')
    } catch {
      setFailure({ kind: 'network', message: PROFILE_NETWORK_ERROR_MESSAGE, fields: {} })
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      aria-label="个人资料"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <Card>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <Avatar
              size="md"
              src={previewUrl}
              name={displayName}
              alt="头像预览"
              className="shrink-0"
            />

            <div className="flex flex-1 flex-col gap-2">
              <label htmlFor={AVATAR_URL_ID} className="text-sm font-medium">
                头像地址
              </label>
              <Input
                id={AVATAR_URL_ID}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={values.avatarUrl}
                aria-describedby={describedByIds(
                  AVATAR_HINT_ID,
                  fieldErrors.avatarUrl ? AVATAR_ERROR_ID : null,
                )}
                aria-invalid={fieldErrors.avatarUrl ? true : undefined}
                onChange={(event) => update('avatarUrl', event.target.value)}
              />
              <p id={AVATAR_HINT_ID} className="text-xs text-muted-foreground">
                以 https:// 开头的图片链接
              </p>
              {fieldErrors.avatarUrl ? (
                <p id={AVATAR_ERROR_ID} role="alert" className="text-sm text-destructive">
                  {fieldErrors.avatarUrl}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor={NICKNAME_ID} className="text-sm font-medium">
                昵称
              </label>
              <span id={NICKNAME_COUNT_ID} className="text-xs text-muted-foreground">
                {`${codePointLength(values.nickname)} / ${NICKNAME_MAX}`}
              </span>
            </div>
            <Input
              id={NICKNAME_ID}
              type="text"
              placeholder={fallbackName}
              value={values.nickname}
              aria-describedby={describedByIds(
                NICKNAME_HINT_ID,
                NICKNAME_COUNT_ID,
                fieldErrors.nickname ? NICKNAME_ERROR_ID : null,
              )}
              aria-invalid={fieldErrors.nickname ? true : undefined}
              onChange={(event) => update('nickname', event.target.value)}
            />
            <p id={NICKNAME_HINT_ID} className="text-xs text-muted-foreground">
              {`${NICKNAME_MIN}–${NICKNAME_MAX} 个字符`}
            </p>
            {fieldErrors.nickname ? (
              <p id={NICKNAME_ERROR_ID} role="alert" className="text-sm text-destructive">
                {fieldErrors.nickname}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor={BIO_ID} className="text-sm font-medium">
                简介
              </label>
              <span id={BIO_COUNT_ID} className="text-xs text-muted-foreground">
                {`${codePointLength(values.bio)} / ${BIO_MAX}`}
              </span>
            </div>
            <Textarea
              id={BIO_ID}
              value={values.bio}
              aria-describedby={describedByIds(
                BIO_HINT_ID,
                BIO_COUNT_ID,
                fieldErrors.bio ? BIO_ERROR_ID : null,
              )}
              aria-invalid={fieldErrors.bio ? true : undefined}
              onChange={(event) => update('bio', event.target.value)}
              className="min-h-24"
            />
            <p id={BIO_HINT_ID} className="text-xs text-muted-foreground">
              {`最多 ${BIO_MAX} 个字符`}
            </p>
            {fieldErrors.bio ? (
              <p id={BIO_ERROR_ID} role="alert" className="text-sm text-destructive">
                {fieldErrors.bio}
              </p>
            ) : null}
          </div>

          <InterestPicker
            id={INTERESTS_ID}
            value={values.interests}
            onChange={(next) => update('interests', next)}
            describedBy={fieldErrors.interests ? INTERESTS_ERROR_ID : undefined}
          />
          {fieldErrors.interests ? (
            <p id={INTERESTS_ERROR_ID} role="alert" className="text-sm text-destructive">
              {fieldErrors.interests}
            </p>
          ) : null}

          {showFailure && failure ? (
            <div
              role="alert"
              className="flex flex-col gap-1 rounded-md border border-destructive/40 p-3 text-sm"
            >
              <p className="text-destructive">{failure.message}</p>
              {failure.kind === 'session' ? (
                <Link
                  href={LOGIN_HREF}
                  className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  重新登录
                </Link>
              ) : null}
            </div>
          ) : null}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending} aria-busy={pending ? true : undefined}>
            {pending ? '保存中…' : '保存'}
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            {notice}
          </span>
        </CardFooter>
      </Card>
    </form>
  )
}
