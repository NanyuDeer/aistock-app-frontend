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

/* ==========================================================================
 * 研判详情（/api/agent/report/review/:date 的 content.five_questions）
 * 契约见 docs/superpowers/plans/2026-12-19-review-five-questions-chain.md §1
 * ========================================================================== */

/** 五问固定 key（展示顺序与标题由前端 judgmentDisplay.ts 锁定） */
export type FiveQuestionKey =
  | 'world_change'
  | 'transmission'
  | 'expectation'
  | 'pricing'
  | 'regime_break'

/** 问题/claim 状态（四态） */
export type FiveQuestionStatus = 'confirmed' | 'hypothesis' | 'insufficient' | 'not_applicable'

/** 问题下的单条结论（questions_view[].claims[]） */
export interface FiveQuestionClaimView {
  claim_id?: string
  statement?: string
  status?: string
}

/** Q2 传导深度（FB-3/FB-4：fact/mechanism/flow 三档 + 自评标记 + 链条） */
export interface TransmissionDepthView {
  depth?: 'fact' | 'mechanism' | 'flow' | string
  self_assessed?: boolean
  chain?: string[]
}

/** Q4 定价三句话（FB-5：已含 / 未含 / 何时重定价） */
export interface PricingThreeView {
  priced_in?: string | null
  not_priced_in?: string | null
  repricing_trigger?: string | null
}

/** 五问单块视图 */
export interface FiveQuestionView {
  key: FiveQuestionKey | string
  title?: string
  status?: FiveQuestionStatus | string
  claims?: FiveQuestionClaimView[]
  missing?: string[]
  sources?: string[]
  transmission_depth?: TransmissionDepthView | null
  pricing?: PricingThreeView | null
}

/** 五问分歧（FB-8） */
export interface FiveQuestionConflict {
  kind?: string
  parties?: string[]
  resolution?: string
  reason?: string
}

/** 反证覆盖范围（只含自有证据，搜索证据被排除） */
export interface RefutationCoverage {
  total?: number
  admitted?: number
  excluded?: Record<string, number> | null
  start?: string | null
  end?: string | null
  cutoff?: string | null
}

/** 逐条反证的失效条件（条件/窗口/验证日） */
export interface RefutationInvalidIf {
  condition?: string
  window?: string
  verify_at?: string
}

/** 逐条 claim 的反证结果 */
export interface ClaimRefutationView {
  claim_id?: string
  verdict?: 'overturned' | 'weakened' | 'unknown' | string
  reason?: string
  evidence_ids?: string[]
  alternative?: string | null
  invalid_if?: RefutationInvalidIf | null
}

/** 独立反证整体结果（任务 6 / FB 反对意见块） */
export interface RefutationResultView {
  overall_verdict?: 'overturned' | 'weakened' | 'upheld' | 'inconclusive' | string
  overall_reason?: string
  evidence_ids?: string[]
  claim_refutations?: ClaimRefutationView[]
  coverage?: RefutationCoverage | null
}

/** 证据来源条目（FB-7 来源 chip） */
export interface FiveQuestionSource {
  evidence_id?: string
  kind?: string
  provider?: string
  title?: string
  url?: string | null
  occurred_at?: string | null
  published_at?: string | null
  fetched_at?: string | null
  admission?: string
  quality?: string
}

/** 跨期观察（trend/temporary/unclear） */
export interface CrossPeriodView {
  label?: 'trend' | 'temporary' | 'unclear' | string
  window?: number
  dates?: string[]
  missing_dates?: string[]
  reason?: string
}

/** stop_check 留痕 */
export interface StopCheckView {
  passed?: boolean
  checked?: number
  failures?: string[]
  downgrade_hint?: string
}

/** 影子审计摘要 */
export interface ShadowAuditView {
  shadow_status?: string
  evidence_ledger_entries?: number
  revision_events?: number
  gap_rounds?: number
  refutation_overall?: string
  stop_check_passed?: boolean
  [key: string]: unknown
}

/** 证据账本摘要 */
export interface EvidenceLedgerSummary {
  entries?: number
  source_ids?: string[]
  [key: string]: unknown
}

/** 报告权威结论摘要（后增加性字段：统一主因/置信度/状态，旧报告可能缺失） */
export interface FiveQuestionsAttribution {
  status?: string
  confidence?: string
  primary_chain_id?: string | null
  alternative_chain_id?: string | null
  primary_verdict?: string
}

/** 研判五问完整载荷（content.five_questions） */
export interface FiveQuestionsPayload {
  schema_version?: string
  date?: string
  judgment_id?: string
  parent_judgment_ids?: string[]
  judgment?: Record<string, unknown>
  attribution?: FiveQuestionsAttribution
  claims?: Array<Record<string, unknown>>
  questions_view?: FiveQuestionView[]
  conflicts?: FiveQuestionConflict[]
  refutation?: RefutationResultView | null
  refutation_note?: string | null
  sources?: FiveQuestionSource[]
  evidence_ledger?: EvidenceLedgerSummary | null
  cross_period?: CrossPeriodView | null
  stop_check?: StopCheckView | null
  notification?: string | null
  shadow_audit?: ShadowAuditView | null
}

/** /api/agent/report/review/:date 的单行响应（旧报告仅有旧字段） */
export interface ReviewReportContent {
  schema_version?: string
  snapshot_id?: string
  five_questions?: FiveQuestionsPayload | null
  display_report?: unknown
  market_trace?: unknown
  [key: string]: unknown
}

export interface ReviewReportRow {
  report_type?: string
  report_date?: string
  status?: string
  data_source?: string | null
  created_at?: string
  content?: ReviewReportContent
}

type ReviewReportEnvelope = {
  code?: number
  message?: string
  data?: ReviewReportRow | null
}

/**
 * 解包 review 报告响应：
 * request.ts 拦截器对 `{code:0|200, data}` 已直接返回 data；
 * 但后端无数据时返回 `{code:404, message:"报告未生成", data:null}` 会走拦截器 reject，
 * 且 `{code:0, data:null}` 会因 `data ?? response.data` 回落成整个信封 → 这里统一收窄为行或 null。
 */
function unwrapReviewReport(res: ReviewReportRow | ReviewReportEnvelope | null | undefined): ReviewReportRow | null {
  if (!res || typeof res !== 'object') return null
  if ('code' in res) {
    const envelope = res as ReviewReportEnvelope
    const data = envelope.data
    if (!data || typeof data !== 'object') return null
    return data
  }
  const row = res as ReviewReportRow
  if ('content' in row || row.report_type || row.report_date) return row
  return null
}

function isReportNotGeneratedError(e: unknown): boolean {
  const err = e as { message?: string; errMsg?: string; statusCode?: number } | null
  if (!err) return false
  if (err.statusCode === 404) return true
  const message = err.message || err.errMsg || ''
  return message.includes('报告未生成')
}

export const reviewReportApi = {
  /**
   * 读取指定日的 review 研判报告（含 content.five_questions）。
   * GET /agent/report/review/:date；无数据（null / 404 报告未生成）返回 null，不抛；
   * 网络或服务异常继续抛出，由页面展示错误态。
   */
  async getByDate(date: string): Promise<ReviewReportRow | null> {
    try {
      const res = await request.get<ReviewReportRow | ReviewReportEnvelope | null>(
        `/agent/report/review/${encodeURIComponent(date)}`,
      )
      return unwrapReviewReport(res)
    } catch (e: unknown) {
      if (isReportNotGeneratedError(e)) return null
      throw e
    }
  },
}
