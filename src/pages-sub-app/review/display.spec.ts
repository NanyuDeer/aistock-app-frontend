import { describe, expect, it } from 'vitest'
import type { ReviewRerunItem } from '@/shared/api/modules/review'
import { discoveryText, primaryText, statusText } from './display'

function item(overrides: Partial<ReviewRerunItem> = {}): ReviewRerunItem {
  return {
    date: '2026-12-02',
    baseline: {
      status: 'confirmed',
      primary: 'industry_technology_supply',
      confidence: 'medium',
      candidates: 4,
      evidence: 0,
      revisions: 0,
      summary: '旧链',
    },
    candidate: {
      status: 'hypothesis',
      primary: null,
      confidence: 'low',
      candidates: 4,
      evidence: 5,
      revisions: 3,
      summary: '新链',
    },
    ...overrides,
  }
}

describe('review rerun display', () => {
  it('状态空值/未知值不显示空白', () => {
    expect(statusText('confirmed')).toBe('已确认')
    expect(statusText('hypothesis')).toBe('假设')
    expect(statusText(null)).toBe('未知')
    expect(statusText('weird')).toBe('weird')
  })

  it('主因空值明确显示未确认，已知类别翻译成中文', () => {
    expect(primaryText(null)).toBe('主因未确认')
    expect(primaryText('market_positioning_liquidity')).toBe('市场定位 / 流动性')
  })

  it('现象变化带出前/后与主因', () => {
    expect(
      discoveryText(
        item({
          discovery: { before: 'no_phenomenon', after: 'detected', primary: 'broad_rally' },
        }),
      ),
    ).toBe('no_phenomenon -> detected · broad_rally')
    expect(discoveryText(item())).toBe('未知 -> 未知')
  })
})
