/**
 * 验证码的共享口径常量。
 *
 * 前后端无法共享代码常量，因此约定两侧各自声明并在单测里断言；后端对应项是
 * `app.auth.verification` 下的 `max-attempts`（码长）与 `resend-cooldown`。
 */

/** 验证码位数：与后端「6 位数字」的判定一致。 */
export const CODE_LENGTH = 6

/** 重发冷却秒数：与后端 `resend-cooldown=60s` 取同一值，任一侧改动都应让对侧单测变红。 */
export const RESEND_COOLDOWN_SECONDS = 60
