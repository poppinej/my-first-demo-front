'use server'

import { revalidatePath } from 'next/cache'

/** 重新取数详情页：作用域只到动态详情路由。 */
export async function retryPostDetail(): Promise<void> {
  revalidatePath('/posts/[id]', 'page')
}
