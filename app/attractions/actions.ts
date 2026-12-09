'use server'

import { revalidatePath } from 'next/cache'

/** 重新取数景点列表：作用域只到 `/attractions`。 */
export async function retryAttractions(): Promise<void> {
  revalidatePath('/attractions')
}
