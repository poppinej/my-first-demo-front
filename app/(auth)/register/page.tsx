import type { Metadata } from 'next'

import { RegisterForm } from '@/components/auth/register-form'

export const metadata: Metadata = {
  title: '注册',
}

/**
 * `/register` 页面：只放标题与表单。
 *
 * 成功后的去向由表单决定（统一跳 `/verify`），本页不区分邮箱是否已存在。
 */
export default function RegisterPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">注册</h1>
        <p className="mt-1 text-sm text-muted-foreground">使用邮箱与密码创建账号</p>
      </div>

      <RegisterForm />
    </section>
  )
}
