/**
 * 列表卡片上的互动计数展示：超过 999 时缩写为 `k` / `m`。
 *
 * 采用**截断**而不是四舍五入（1099 显示 `1k`），避免把 999 显示成 `1000` 一类的
 * 「越缩越大」；整千不留 `.0`。负数与非有限值按 `0` 处理，防御后端脏数据。
 */
function abbreviate(value: number, divisor: number, unit: string): string {
  // 先除以 divisor/10 再取整，等价于「截断到一位小数」，同时避开乘 10 的浮点误差。
  const truncated = Math.floor(value / (divisor / 10)) / 10

  return `${truncated}${unit}`
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    return '0'
  }

  if (value >= 1_000_000) {
    return abbreviate(value, 1_000_000, 'm')
  }

  if (value >= 1000) {
    return abbreviate(value, 1000, 'k')
  }

  return String(Math.floor(value))
}
