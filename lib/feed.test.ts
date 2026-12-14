import { describe, expect, it } from 'vitest'

import type { PostListItem } from '@/lib/api'

import { mergePostItems, nextFeedRequest } from './feed'

function makeItem(id: string): PostListItem {
  return {
    id,
    title: `帖子 ${id}`,
    coverImage: '',
    publishedAt: '2026-12-01T08:00:00Z',
    tags: [],
    authorId: '7',
    authorName: '用户000007',
    authorAvatar: '',
    commentCount: 0,
    upCount: 0,
    collectCount: 0,
  }
}

describe('nextFeedRequest', () => {
  it('最新排序用游标翻页', () => {
    expect(nextFeedRequest({ sort: 'latest', page: 1, nextCursor: 'abc', hasMore: true })).toEqual({
      sort: 'latest',
      cursor: 'abc',
    })
  })

  it('计数排序用页码翻页', () => {
    expect(nextFeedRequest({ sort: 'upvotes', page: 1, nextCursor: null, hasMore: true })).toEqual({
      sort: 'upvotes',
      page: 2,
    })
    expect(nextFeedRequest({ sort: 'comments', page: 3, nextCursor: null, hasMore: true })).toEqual(
      { sort: 'comments', page: 4 },
    )
  })

  it('没有更多时不再请求', () => {
    expect(
      nextFeedRequest({ sort: 'comments', page: 2, nextCursor: null, hasMore: false }),
    ).toBeNull()
  })

  it('最新排序缺少游标时不请求', () => {
    expect(nextFeedRequest({ sort: 'latest', page: 1, nextCursor: null, hasMore: true })).toBeNull()
  })
})

describe('mergePostItems', () => {
  it('按标识去重，已有顺序不变，新条目追加在后', () => {
    const merged = mergePostItems([makeItem('1'), makeItem('2')], [makeItem('2'), makeItem('3')])

    expect(merged.map((item) => item.id)).toEqual(['1', '2', '3'])
  })

  it('全部重复时返回原数组内容', () => {
    const merged = mergePostItems([makeItem('1')], [makeItem('1')])

    expect(merged.map((item) => item.id)).toEqual(['1'])
  })
})
