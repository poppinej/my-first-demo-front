'use server'

import { revalidatePath } from 'next/cache'

/** 重新取数帖子列表：作用域只到 `/posts`，不影响首页与详情页。 */
export async function retryPosts(): Promise<void> {
  revalidatePath('/posts')
}
