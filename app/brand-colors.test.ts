import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(path.resolve(process.cwd(), 'app', 'globals.css'), 'utf8')

interface Oklch {
  l: number
  c: number
  h: number
}

function extractBlock(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))

  if (!match) {
    throw new Error(`未找到 ${selector} 变量块`)
  }

  return match[1]
}

function readToken(block: string, name: string): string {
  const match = block.match(new RegExp(`${name}:\\s*([^;]+);`))

  if (!match) {
    throw new Error(`未找到 ${name}`)
  }

  return match[1].trim()
}

function parseOklch(value: string): Oklch {
  const match = value.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/)

  if (!match) {
    throw new Error(`无法解析颜色：${value}`)
  }

  return { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) }
}

/** oklch -> 线性 sRGB（D5 换算矩阵）。 */
function toLinearSrgb({ l, c, h }: Oklch): [number, number, number] {
  const hue = (h * Math.PI) / 180
  const a = c * Math.cos(hue)
  const b = c * Math.sin(hue)

  const lPrime = l + 0.3963377774 * a + 0.2158037573 * b
  const mPrime = l - 0.1055613458 * a - 0.0638541728 * b
  const sPrime = l - 0.0894841775 * a - 1.291485548 * b

  const l3 = lPrime ** 3
  const m3 = mPrime ** 3
  const s3 = sPrime ** 3

  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ]
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => Math.min(1, Math.max(0, channel))) as [
    number,
    number,
    number,
  ]

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(foreground: string, background: string): number {
  const fg = relativeLuminance(toLinearSrgb(parseOklch(foreground)))
  const bg = relativeLuminance(toLinearSrgb(parseOklch(background)))
  const [light, dark] = fg >= bg ? [fg, bg] : [bg, fg]

  return (light + 0.05) / (dark + 0.05)
}

describe('品牌色板', () => {
  const root = extractBlock(':root')
  const dark = extractBlock('.dark')

  it('主色不是灰阶', () => {
    expect(parseOklch(readToken(root, '--primary')).c).toBeGreaterThan(0.05)
  })

  it('背景为暖色而非纯白', () => {
    expect(parseOklch(readToken(root, '--background')).c).toBeGreaterThan(0.001)
  })

  it('主色与其前景对比度不低于 4.5:1', () => {
    const ratio = contrastRatio(
      readToken(root, '--primary'),
      readToken(root, '--primary-foreground'),
    )

    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('dark 模式主色非灰阶且对比度达标', () => {
    const primary = readToken(dark, '--primary')

    expect(parseOklch(primary).c).toBeGreaterThan(0.05)
    expect(contrastRatio(primary, readToken(dark, '--primary-foreground'))).toBeGreaterThanOrEqual(
      4.5,
    )
  })
})
