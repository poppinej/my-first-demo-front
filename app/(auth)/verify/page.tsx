import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '验证邮箱',
}

/** 三个验证步骤：只讲下一步做什么，不出现邮箱地址与账号状态。 */
const STEPS = [
  '打开注册时填写的邮箱收件箱',
  '找到来自 WanderChina 的验证邮件',
  '点击邮件中的验证链接完成验证',
]

/**
 * `/verify` 页面：注册成功与未验证邮箱登录被拦截后都会落到这里。
 *
 * 纯静态说明页，没有输入框、没有「重新发送」入口，也不显示任何账号信息。
 */
export default function VerifyPage() {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">请验证邮箱</h1>
        <p className="mt-1 text-sm text-muted-foreground">验证邮件已发送，请前往邮箱完成验证。</p>
      </div>

      <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <p className="text-sm text-muted-foreground">完成验证后，回到首页重新登录即可。</p>
    </section>
  )
}
