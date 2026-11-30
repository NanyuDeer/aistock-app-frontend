/**
 * 市场洞见研判结果（洞见卡用）。
 *
 * 数据来自 `GET /api/market-insight`（登录态），一行一天：
 * 局面 / 变化 / 矛盾 / 位置 / 基线 / 约束 / 失效条件。
 *
 * 注意：`metrics` 里的数字是画格子图用的，不要拿 `phenomenon` 这类文案去反解。
 */
import request from '../request'

export interface MarketInsightRegime {
  id: string
  label: string
  meaning: string
  days: number
}

export interface MarketInsightBaseline {
  cell: string
  text: string
  n_eff: number
  p25: number
  p50: number
  p75: number
  prob_up: number
}

export interface MarketInsightMetrics {
  up_ratio: number
  limit_up: number
  limit_down: number
  traded: number
  ew_ret: number
  purge_drawdown: number | null
  purge_days: number | null
  buckets: {
    breadth: number | null
    vol: number | null
    margin: number | null
  }
}

export interface MarketInsight {
  date: string
  phenomenon: string
  position: {
    breadth: string
    vol: string
    margin: string
    summary: string
  }
  regime: MarketInsightRegime
  shift: string | null
  conflict: string | null
  baseline: MarketInsightBaseline[]
  constraint: string
  invalidation: string[]
  metrics: MarketInsightMetrics
  degraded: string[]
  spec_version: string
  computed_at?: string | null
}

export const marketInsightApi = {
  /** 不传 date 取最新一天；无数据时接口返回 404，调用方按"不渲染"处理 */
  get(date?: string) {
    return request.get<MarketInsight>('/market-insight', {
      params: date ? { date } : {},
    })
  },
}
