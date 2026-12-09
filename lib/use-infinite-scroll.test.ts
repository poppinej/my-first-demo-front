import { act, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useInfiniteScroll } from './use-infinite-scroll'

type FakeCallback = (entries: Array<{ isIntersecting: boolean }>) => void

/** 观察者桩：记录每次创建与观察目标，供用例手动触发「进入视口」。 */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []

  readonly observed: Element[] = []
  readonly root = null
  readonly rootMargin = ''
  readonly thresholds: number[] = []

  constructor(readonly callback: FakeCallback) {
    FakeIntersectionObserver.instances.push(this)
  }

  observe(target: Element): void {
    this.observed.push(target)
  }

  unobserve(): void {}

  disconnect(): void {
    this.observed.length = 0
  }

  takeRecords(): [] {
    return []
  }
}

function Harness({ disabled, onReachEnd }: { disabled: boolean; onReachEnd: () => void }) {
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({ disabled, onReachEnd })

  return createElement('div', { ref: sentinelRef, 'data-testid': 'sentinel' })
}

describe('useInfiniteScroll', () => {
  beforeEach(() => {
    FakeIntersectionObserver.instances = []
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('哨兵进入视口时触发回调', () => {
    const onReachEnd = vi.fn()
    render(createElement(Harness, { disabled: false, onReachEnd }))

    expect(FakeIntersectionObserver.instances).toHaveLength(1)

    act(() => {
      FakeIntersectionObserver.instances[0]?.callback([{ isIntersecting: true }])
    })

    expect(onReachEnd).toHaveBeenCalledTimes(1)
  })

  it('哨兵未进入视口时不触发', () => {
    const onReachEnd = vi.fn()
    render(createElement(Harness, { disabled: false, onReachEnd }))

    act(() => {
      FakeIntersectionObserver.instances[0]?.callback([{ isIntersecting: false }])
    })

    expect(onReachEnd).not.toHaveBeenCalled()
  })

  it('disabled 时不创建观察者', () => {
    const onReachEnd = vi.fn()
    render(createElement(Harness, { disabled: true, onReachEnd }))

    expect(FakeIntersectionObserver.instances).toHaveLength(0)
  })

  it('从 disabled 变回可用后才开始观察', () => {
    const onReachEnd = vi.fn()
    const view = render(createElement(Harness, { disabled: true, onReachEnd }))

    view.rerender(createElement(Harness, { disabled: false, onReachEnd }))

    expect(FakeIntersectionObserver.instances).toHaveLength(1)

    act(() => {
      FakeIntersectionObserver.instances[0]?.callback([{ isIntersecting: true }])
    })

    expect(onReachEnd).toHaveBeenCalledTimes(1)
  })

  it('环境没有 IntersectionObserver 时静默跳过，不抛错', () => {
    vi.stubGlobal('IntersectionObserver', undefined)

    expect(() =>
      render(createElement(Harness, { disabled: false, onReachEnd: vi.fn() })),
    ).not.toThrow()
  })
})
