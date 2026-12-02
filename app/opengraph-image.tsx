import { ImageResponse } from 'next/og'
import { BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'

export const alt = `${BRAND_NAME} — ${BRAND_TAGLINE}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/**
 * 站点分享图：宣纸底 + 朱砂品牌字 + 英文定位，纯系统字体，构建期动态生成。
 */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FBF7F0',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ fontSize: 104, fontWeight: 700, color: '#B23A25', letterSpacing: 3 }}>
        {BRAND_NAME}
      </div>
      <div style={{ marginTop: 28, fontSize: 42, color: '#3A2E28' }}>{BRAND_TAGLINE}</div>
      <div style={{ marginTop: 20, fontSize: 26, color: '#6B5B52' }}>
        Cities · Attractions · Stories
      </div>
    </div>,
    size,
  )
}
