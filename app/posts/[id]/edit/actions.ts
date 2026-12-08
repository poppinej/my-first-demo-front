'use server'

import { revalidatePath } from 'next/cache'

/** 编辑页重试：只让该动态路由重新取数，避免整站缓存一起失效。 */
export async function retryEditPost(): Promise<void> {
  revalidatePath('/posts/[id]/edit', 'page')
}
