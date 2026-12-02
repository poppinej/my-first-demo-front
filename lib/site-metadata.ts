import type { Metadata } from 'next'
import { BRAND_DESCRIPTION, BRAND_NAME, BRAND_TITLE } from './brand'

/** 部署站点基址：未配置时回退到本地开发端口，保证分享图能解析为绝对地址。 */
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5173'

/** 站点级元数据：标题模板、描述与 Open Graph 分享信息。 */
export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: BRAND_TITLE,
    template: `%s | ${BRAND_NAME}`,
  },
  description: BRAND_DESCRIPTION,
  openGraph: {
    title: BRAND_TITLE,
    description: BRAND_DESCRIPTION,
    siteName: BRAND_NAME,
    type: 'website',
  },
}
