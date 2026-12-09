import { describe, expect, it } from 'vitest'

import {
  ATTRACTION_TOPICS,
  attractionDetailHref,
  attractionHref,
  attractionTopicLabel,
  isAttractionTopic,
} from './attractions'

describe('isAttractionTopic', () => {
  it('接受固定四值', () => {
    expect(ATTRACTION_TOPICS.map((topic) => topic.value)).toEqual([
      'history',
      'nature',
      'city-walk',
      'food',
    ])
    for (const topic of ATTRACTION_TOPICS) {
      expect(isAttractionTopic(topic.value)).toBe(true)
    }
  })

  it('拒绝未知值、空串与 undefined', () => {
    expect(isAttractionTopic('shopping')).toBe(false)
    expect(isAttractionTopic('History')).toBe(false)
    expect(isAttractionTopic('')).toBe(false)
    expect(isAttractionTopic(undefined)).toBe(false)
  })
})

describe('attractionTopicLabel', () => {
  it('已知主题码返回中文标签', () => {
    expect(attractionTopicLabel('history')).toBe('历史')
    expect(attractionTopicLabel('city-walk')).toBe('城市漫步')
  })

  it('未知主题码原样返回，避免展示空白', () => {
    expect(attractionTopicLabel('shopping')).toBe('shopping')
  })
})

describe('attractionHref', () => {
  it('无筛选时返回列表首页', () => {
    expect(attractionHref()).toBe('/attractions')
    expect(attractionHref({})).toBe('/attractions')
  })

  it('第 1 页省略 page 参数', () => {
    expect(attractionHref({ page: 1 })).toBe('/attractions')
    expect(attractionHref({ page: 1, city: 'beijing' })).toBe('/attractions?city=beijing')
  })

  it('页码与筛选按 page、city、topic 顺序拼接', () => {
    expect(attractionHref({ page: 2, city: 'beijing', topic: 'history' })).toBe(
      '/attractions?page=2&city=beijing&topic=history',
    )
  })

  it('只拼接存在的参数', () => {
    expect(attractionHref({ page: 3 })).toBe('/attractions?page=3')
    expect(attractionHref({ topic: 'food' })).toBe('/attractions?topic=food')
  })
})

describe('attractionDetailHref', () => {
  it('单段 slug 拼出站内详情路径', () => {
    expect(attractionDetailHref('forbidden-city-palace')).toBe('/attractions/forbidden-city-palace')
  })

  it('多段 kebab slug 原样保留', () => {
    expect(attractionDetailHref('chengdu-hotpot-street')).toBe('/attractions/chengdu-hotpot-street')
  })
})
