/**
 * 时间展示统一按 `Asia/Shanghai` 格式化。
 *
 * 后端下发的是 UTC（带 `Z`、毫秒精度）；若交给浏览器按本地时区渲染，服务端与客户端
 * 输出会不一致并触发 hydration 警告。格式固定为 `YYYY-MM-DD HH:mm`。
 */
const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** 空值或不可解析的时间返回 `null`，由调用方决定是否渲染该区域。 */
export function formatDateTime(value?: string | null): string | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  const parts = DATE_TIME_FORMATTER.formatToParts(date)
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''

  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`
}
