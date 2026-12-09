'use server'

import { revalidatePath } from 'next/cache'

/** 重新取数景点详情页：作用域只到动态详情路由。 */
export async function retryAttractionDetail(): Promise<void> {
  revalidatePath('/attractions/[slug]', 'page')
}
