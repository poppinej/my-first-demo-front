'use server'

import { revalidatePath } from 'next/cache'

/** 重新取数本人资料：作用域只到 `/me`，不影响其他页面。 */
export async function retryMeProfile(): Promise<void> {
  revalidatePath('/me')
}
