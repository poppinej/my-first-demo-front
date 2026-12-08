import { describe, expect, it } from 'vitest'

import {
  normalizePostFailure,
  normalizeTags,
  toCreatePayload,
  toUpdatePayload,
  validatePost,
  type PostFormValues,
  type PostSnapshot,
} from './post-form'

const VALID: PostFormValues = {
  title: '北京三日',
  content: '# 第一天\n\n故宫',
  coverImage: 'https://example.com/cover.jpg',
  tags: ['city-walk', 'food'],
}

describe('validatePost', () => {
  it('合法输入不产生任何错误', () => {
    expect(validatePost(VALID)).toEqual({})
  })

  it('标题去空白后为空时报错', () => {
    expect(validatePost({ ...VALID, title: '   ' })).toMatchObject({ title: expect.any(String) })
  })

  it('标题超过 200 字符时报错', () => {
    expect(validatePost({ ...VALID, title: 'a'.repeat(201) })).toMatchObject({
      title: expect.any(String),
    })
    expect(validatePost({ ...VALID, title: 'a'.repeat(200) })).toEqual({})
  })

  it('正文为空或只有空白时报错', () => {
    expect(validatePost({ ...VALID, content: '' })).toMatchObject({ content: expect.any(String) })
    expect(validatePost({ ...VALID, content: '  \n ' })).toMatchObject({
      content: expect.any(String),
    })
  })

  it('正文超过 50000 字符时报错', () => {
    expect(validatePost({ ...VALID, content: 'a'.repeat(50001) })).toMatchObject({
      content: expect.any(String),
    })
  })

  it('封面为空不报错，相对路径与危险协议报错', () => {
    expect(validatePost({ ...VALID, coverImage: '' })).toEqual({})
    expect(validatePost({ ...VALID, coverImage: 'cover.jpg' })).toMatchObject({
      coverImage: expect.any(String),
    })
    expect(validatePost({ ...VALID, coverImage: 'javascript:alert(1)' })).toMatchObject({
      coverImage: expect.any(String),
    })
    expect(validatePost({ ...VALID, coverImage: 'https://example.com/a.png' })).toEqual({})
  })

  it('标签超过 8 项或格式非法时报错', () => {
    expect(
      validatePost({ ...VALID, tags: Array.from({ length: 9 }, (_, i) => `tag-${i}`) }),
    ).toMatchObject({ tags: expect.any(String) })
    expect(validatePost({ ...VALID, tags: ['Food'] })).toMatchObject({ tags: expect.any(String) })
    expect(validatePost({ ...VALID, tags: ['has space'] })).toMatchObject({
      tags: expect.any(String),
    })
    expect(validatePost({ ...VALID, tags: ['under_score'] })).toMatchObject({
      tags: expect.any(String),
    })
    expect(validatePost({ ...VALID, tags: ['a'.repeat(33)] })).toMatchObject({
      tags: expect.any(String),
    })
  })
})

describe('normalizeTags', () => {
  it('小写化并去重，保留首次出现顺序', () => {
    expect(normalizeTags(['Food', 'food', 'City-Walk', 'city-walk'])).toEqual(['food', 'city-walk'])
  })

  it('丢弃空白项并最多保留 8 项', () => {
    expect(normalizeTags(['', '  ', 'food'])).toEqual(['food'])
    expect(normalizeTags(Array.from({ length: 10 }, (_, i) => `tag-${i}`))).toHaveLength(8)
  })
})

describe('normalizePostFailure', () => {
  it('40000 把字段错误落到对应字段，未匹配文案并入表单级', () => {
    const failure = normalizePostFailure(400, {
      code: 40000,
      message: '参数校验失败',
      data: {
        fields: [
          { field: 'title', message: '标题不超过 200 字符' },
          { field: 'tags', message: '标签最多 8 个' },
          { field: 'author', message: '作者不存在' },
        ],
      },
    })

    expect(failure.kind).toBe('field')
    expect(failure.fields.title).toBe('标题不超过 200 字符')
    expect(failure.fields.tags).toBe('标签最多 8 个')
    expect(failure.fields).not.toHaveProperty('author')
    expect(failure.message).toContain('作者不存在')
  })

  it('40100 归为凭证失效', () => {
    const failure = normalizePostFailure(401, { code: 40100, message: '登录已过期', data: null })

    expect(failure.kind).toBe('auth')
    expect(failure.message).toBe('登录已过期')
  })

  it('40300 归为账号未验证', () => {
    const failure = normalizePostFailure(403, { code: 40300, message: '请先验证邮箱', data: null })

    expect(failure.kind).toBe('unverified')
    expect(failure.message).toBe('请先验证邮箱')
  })

  it('42300 取出剩余秒数', () => {
    const failure = normalizePostFailure(423, {
      code: 42300,
      message: '尝试次数过多',
      data: { retryAfterSeconds: 900 },
    })

    expect(failure.kind).toBe('locked')
    expect(failure.retryAfterSeconds).toBe(900)
  })

  it('40301 等业务失败保留后端文案', () => {
    const failure = normalizePostFailure(403, {
      code: 40301,
      message: '无权操作该帖子',
      data: null,
    })

    expect(failure.kind).toBe('unknown')
    expect(failure.message).toBe('无权操作该帖子')
  })

  it('响应体没有 code 时归为网络失败', () => {
    const failure = normalizePostFailure(502, null)

    expect(failure.kind).toBe('network')
    expect(failure.message).not.toBe('')
  })
})

describe('toCreatePayload', () => {
  it('封面为空时省略字段，标签规范化后提交', () => {
    const payload = toCreatePayload(
      { ...VALID, coverImage: '  ', tags: ['Food', 'food', 'city-walk'] },
      'draft',
    )

    expect(payload).toEqual({
      title: '北京三日',
      content: '# 第一天\n\n故宫',
      tags: ['food', 'city-walk'],
      status: 'draft',
    })
  })
})

describe('toUpdatePayload', () => {
  const ORIGINAL: PostSnapshot = {
    title: '北京三日',
    content: '# 第一天\n\n故宫',
    coverImage: 'https://example.com/cover.jpg',
    tags: ['city-walk', 'food'],
    status: 'published',
  }

  it('未改动任何字段时载荷为空', () => {
    const payload = toUpdatePayload(
      ORIGINAL,
      {
        title: ORIGINAL.title,
        content: ORIGINAL.content,
        coverImage: ORIGINAL.coverImage ?? '',
        tags: ORIGINAL.tags,
      },
      ORIGINAL.status,
    )

    expect(payload).toEqual({})
  })

  it('清空封面提交 null、清空标签提交空数组', () => {
    const payload = toUpdatePayload(
      ORIGINAL,
      { ...ORIGINAL, coverImage: '', tags: [] },
      ORIGINAL.status,
    )

    expect(payload).toEqual({ coverImage: null, tags: [] })
  })

  it('状态切换单独成项', () => {
    const payload = toUpdatePayload(
      ORIGINAL,
      {
        title: ORIGINAL.title,
        content: ORIGINAL.content,
        coverImage: ORIGINAL.coverImage ?? '',
        tags: ORIGINAL.tags,
      },
      'draft',
    )

    expect(payload).toEqual({ status: 'draft' })
  })
})
