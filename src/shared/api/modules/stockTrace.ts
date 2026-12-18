import request from '../request'

export interface StockTraceEvent {
  event_id: string
  trigger_revision: number
  symbol: string
  stock_name: string
  event_type: 'price'
  direction: 'up' | 'down'
  triggered_at: string
  /** 最近触发/窗口更新时间：事件窗口合并时每次检测都会刷新，列表按此展示"最近异动" */
  window_end_at?: string | null
  latest_price: number
  previous_close: number
  change_pct: number
  threshold_pct: number
  severity: 'medium' | 'high' | 'critical'
  rule_version: string
  analysis_status: 'pending' | 'processing' | 'completed' | 'unavailable' | 'failed'
  /** 简短主因短语（LLM 生成），列表/卡片展示用；无归因结果为 null */
  primary_cause?: string | null
  /** 归因置信度（与 primary_cause 同源：effective artifact 的结果）；无归因结果为 null */
  confidence_level?: 'low' | 'medium' | 'high' | null
  /** 涨停文章命中标记（强时效来源） */
  is_limit_up?: boolean
  read_at?: string | null
  movement_view?: MovementViewV2 | null
  unavailable?: TraceUnavailableView
}

export interface MovementCandidate {
  layer: 'company' | 'sector' | 'market' | 'capital' | 'technical'
  status: 'supported' | 'weak' | 'rejected' | 'insufficient'
  verdict: string
  supportingEvidenceIds: string[]
}

export interface MovementViewV2 {
  schemaVersion: 'movement-view-v2'
  eventId: string
  artifactId: string
  artifactVersion: number
  status: 'confirmed' | 'hypothesis' | 'insufficient' | 'not_applicable'
  confidenceScore?: number
  confidenceLevel?: 'high' | 'medium' | 'low'
  primaryCandidate?: MovementCandidate
  alternatives: MovementCandidate[]
  unresolvedQuestions: string[]
  suggestedActions: string[]
  evidenceCount: number
  generatedAt: string
}

export interface StockTraceArtifact {
  artifactId: string
  artifactVersion: number
  artifactJson: StockTraceArtifactContent
  movementView: MovementViewV2
  createdAt: string
}

export interface TraceEvidence {
  source_id: string
  kind: 'trigger_fact' | 'quote_fact' | 'sector_fact' | 'sector_news' | 'market_fact' | 'announcement' | 'news' | 'capital_fact' | 'technical_fact'
  provider: string
  source_level: 'A' | 'B' | 'C' | 'D'
  title: string
  content_excerpt: string
  canonical_url?: string
  occurred_at?: string
  captured_at?: string
  content_hash: string
}

export interface TraceChainNode {
  nodeId: string
  stage: 'structural_root' | 'trigger' | 'transmission' | 'exposure' | 'repricing' | 'observable_result'
  stageOrder: number
  epistemicType: 'fact' | 'inference' | 'hypothesis'
  status: 'established' | 'partial' | 'not_established'
  claim: string
  evidenceIds: string[]
  counterEvidenceIds: string[]
}

export interface TraceChain {
  chainId: string
  candidateId: string
  role: 'primary' | 'alternative'
  nodes: TraceChainNode[]
}

export interface StockTraceArtifactContent {
  attribution_status?: MovementViewV2['status']
  confidence?: { score?: number; level?: MovementViewV2['confidenceLevel'] }
  primary_chain_id?: string
  candidates?: Array<MovementCandidate & { candidateId: string; rank: number; counterEvidenceIds?: string[] }>
  chains?: TraceChain[]
  contradictions?: string[]
  unresolved_questions?: string[]
  missing_capabilities?: string[]
  suggested_actions?: string[]
  evidence_index?: TraceEvidence[]
}

export type ReviewVerdict = 'overturned' | 'weakened' | 'upheld' | 'inconclusive'
export interface StockReview {
  run_id: string
  created_at: string
  report: null | {
    overall_verdict: ReviewVerdict
    overall_reason: string
    evidence_ids: string[]
    coverage: { admitted: number; total: number; start: string | null; end: string | null; cutoff: string }
    evidence: Array<{ source_id: string; title: string; content: string; captured_at: string; occurred_at: string }>
    claim_refutations: Array<{
      claim_id: string; statement: string; reason: string; alternative: string | null
      verdict: 'overturned' | 'weakened' | 'unknown'; evidence_ids: string[]
    }>
  }
}

export interface StockTraceAnalysisResponse {
  refutations?: StockReview[] | null
  event_id: string
  trigger_revision: number
  processing_status: 'processing' | 'completed' | 'unavailable' | 'failed'
  artifact: StockTraceArtifact | null
  unavailable?: TraceUnavailableView
}

export interface TraceUnavailableView {
  code: 'reason_unavailable'
  message: '原因暂不可用'
  triggerFacts: Record<string, unknown>
}

export interface StockTraceEventPage {
  items: StockTraceEvent[]
  nextCursor: string | null
}

export const stockTraceApi = {
  list(limit = 20, cursor?: string, options?: { visibleOnly?: boolean; since?: string }) {
    return request.get<StockTraceEventPage>('/cn/favorites/movements', {
      params: {
        limit,
        ...(cursor ? { cursor } : {}),
        // opt-in：仅当调用方显式传 visibleOnly 才追加 visible_only（首页 AlertContent 不传，行为不变）
        ...(options?.visibleOnly ? { visible_only: 1 } : {}),
        // opt-in：仅当调用方显式传 since（YYYY-MM-DD）才追加日期下界；老 app-api 忽略该参数时优雅降级为"显示全部"
        ...(options?.since ? { since: options.since } : {}),
      },
    })
  },
  get(eventId: string) {
    return request.get<StockTraceEvent>(`/cn/favorites/movements/${encodeURIComponent(eventId)}`)
  },
  getAnalysis(eventId: string) {
    return request.get<StockTraceAnalysisResponse>(`/cn/favorites/movements/${encodeURIComponent(eventId)}/analysis`)
  },
  markRead(eventId: string) {
    return request.post<{ event_id: string; read: true }>(`/cn/favorites/movements/${encodeURIComponent(eventId)}/read`)
  },
  /**
   * 手动触发一次异动检测（绕过交易时段限制，非交易日也能检测）。
   * `enqueued`：后端顺带补齐归因入队的当日 active 事件数（2026-10-15 起返回）。
   */
  detect() {
    return request.post<{ triggered: boolean; enqueued: number; reason?: 'market_closed' }>('/cn/favorites/movements/detect')
  },
}
