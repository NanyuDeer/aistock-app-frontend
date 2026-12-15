/**
 * review 新旧链回放对照（review_rerun）只读 API。
 *
 * APP 的「交易复盘」只读 `agent_analysis_reports` 的 review 行；rerun 不写 review
 * （12-03 有真实 full 报告），而是写独立类型 `review_rerun`。本模块只读该类型。
 */
import request from '../request'

export interface ReviewRerunArm {
  status: string | null
  primary: string | null
  confidence: string | null
  candidates: number
  evidence: number
  revisions: number
  summary: string | null
  tokens?: number
  duration_ms?: number | null
  error?: string | null
}

export interface ReviewRerunDiscovery {
  before?: string | null
  after?: string | null
  primary?: string | null
}

export interface ReviewRerunItem {
  date: string
  schema_version?: string
  snapshot_id?: string | null
  discovery?: ReviewRerunDiscovery
  baseline: ReviewRerunArm
  candidate: ReviewRerunArm
  note?: string
  generated_at?: string
  created_at?: string
}

export const reviewRerunApi = {
  /** 最近 N 份回放对照（按日期倒序；无数据返回空数组） */
  list(limit = 30): Promise<{ items: ReviewRerunItem[] }> {
    return request.get<{ items: ReviewRerunItem[] }>('/agent/review-rerun', { params: { limit } })
  },

  /** 严格按日期读取；无数据返回 null（后端不降级到最近一份） */
  async getByDate(date: string): Promise<ReviewRerunItem | null> {
    const data = await request.get<ReviewRerunItem | null>(`/agent/review-rerun/${date}`)
    return data ?? null
  },
}
