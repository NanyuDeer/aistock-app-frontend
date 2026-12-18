/**
 * AI 智能体相关 API（App 专属功能）
 */
import request from '../request'
import { API_BASE_URL, WS_BASE_URL, AGENT_WS_BASE_URL } from '@/shared/utils/constants'
import type { BriefingEnvelopeV1, BriefingSlot } from '@/shared/types/briefing'

/**
 * 判断是否为 briefing.v1 信封。
 * 后端查无报告时返回 {code:0,data:null}，响应拦截器 `data ?? response.data`
 * 会把它回退成整个响应体（truthy），因此调用方必须以信封结构为准判空。
 */
function isBriefingEnvelope(value: unknown): value is BriefingEnvelopeV1 {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return record.schema_version === 'briefing.v1'
    && typeof record.slot === 'string'
    && typeof record.date === 'string'
}

/** 归一化简报返回：合法信封原样返回，兼容 {data:信封}，其余（含空态响应体）一律 null */
function normalizeBriefingEnvelope(value: unknown): BriefingEnvelopeV1 | null {
  if (isBriefingEnvelope(value)) return value
  if (value && typeof value === 'object') {
    const nested = (value as Record<string, unknown>).data
    if (isBriefingEnvelope(nested)) return nested
  }
  return null
}

export interface ProgressStep {
  label: string
  status: 'pending' | 'done'
  timestamp: number
}

/** 深度分析引用（对齐 Python DeepReportRef，P2 task-4 冻结结构；前端只读消费） */
export interface DeepReportRef {
  worker?: 'stock' | 'sector' | 'hot_burst'
  report_id?: string | null
  question?: string
  summary?: string
  symbols?: string[]
  tag_codes?: string[]
  created_at?: string
}

/** 执行细节：单个工具调用（D21 二级节点） */
export interface ExecToolStep {
  tool: string          // 工具名（tool_start.tool）
  label?: string        // tool_start 下发的显示名
  startAt: number       // 前端时间戳（ms）
  endAt?: number        // tool_end 配对时间（ms）
  status: 'done' | 'failed'
}

/** 执行细节：一级节点（D21 层级树） */
export interface ExecStepNode {
  node: string          // intermediate 的 node 名（分组 key）
  label: string         // intermediate 下发的 label（后端生成，前端零硬编码）
  startAt: number
  endAt?: number        // 下一节点或 DONE 时间
  tools: ExecToolStep[] // 二级缩进：工具调用序列
  thinkingMs?: number   // llm_start → 首个 text
}

/** AI 思考链单步（流式聚合） */
export interface ReasoningStep {
  node: string           // 节点名（qa_router / skill_executor / ...）
  text: string           // 累积的思考文本
  status: 'streaming' | 'done' | 'failed'
  startAt: number
  endAt?: number
}

/** P11：DONE 事件下发的本轮 token 用量（计划 B 线 2 新增可选字段；HTTP 降级缺失） */
export interface TokenUsage {
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
}

/** P11：结构化卡片负载（计划 C 产出 data，卡片组件按 card_type 消费） */
export interface ChatCard {
  card_type: 'market_snapshot' | 'stock_snapshot' | 'capital_flow' | 'deep' | 'comparison'
  title: string
  data: Record<string, unknown>
}

/** 用户累计 token 用量（GET /api/chat/usage/summary，JWT → openid；无记录全 0） */
export interface TokenUsageSummary {
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  turn_count: number
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  progressSteps?: ProgressStep[]
  lastDeepReport?: DeepReportRef
  execSteps?: ExecStepNode[]
  reasoningSteps?: ReasoningStep[]   // NEW: AI 思考链
  cards?: ChatCard[]                 // P11: DONE 下发的结构化卡片（HTTP 降级/旧协议缺失）
  tokenUsage?: TokenUsage            // P11: DONE 下发的本轮 token 用量（会话本地累加用）
  questions?: string[]               // 追问面板（2026-08-26）：DONE 下发 2-4 条建议追问，缺失=无建议
  timestamp: number
  /** Phase 4-2 Task 3：本地赞/踩反馈（v1 纯前端本地、按 message_id 持久化，不落库；同消息可改选/取消） */
  feedback?: 'up' | 'down'
}

/** 会话维度 token 用量聚合项（P10 线 4/线 6；对应 GET /api/chat/usage/sessions 的 data.items 结构） */
export interface SessionUsageItem {
  session_id: string
  title?: string
  total_tokens: number
  turn_count: number
  last_used_at?: string
}

/** 会话元数据（P9 会话管理；对应后端 /api/chat/sessions 的 data 结构） */
export interface ChatSessionMeta {
  session_id: string
  title: string
  last_message_at?: string
  created_at?: string
}

export interface MarketTraceReviewDisplayReport {
  summary?: unknown
  details?: unknown
  sectors?: unknown
  risks?: unknown
}

/* ===== 大盘溯源 schema 2.0 完整类型树（前端只读消费，字段对齐后端 pydantic models） ===== */

export type MarketTraceConfidence = 'high' | 'medium' | 'low'
export type MarketTraceAttributionStatus = 'confirmed' | 'hypothesis' | 'insufficient' | 'not_applicable'
export type MarketTraceCandidateStatus = 'supported' | 'weak' | 'rejected' | 'insufficient'
export type MarketTraceCandidateCategory =
  | 'global_risk_liquidity'
  | 'domestic_macro_policy'
  | 'industry_technology_supply'
  | 'market_positioning_liquidity'
export type MarketTraceCausalStage =
  | 'structural_root'
  | 'trigger'
  | 'transmission'
  | 'exposure'
  | 'repricing'
  | 'observable_result'
export type MarketTracePhenomenonKind =
  | 'broad_rally'
  | 'broad_decline'
  | 'style_divergence'
  | 'sector_concentration'
  | 'sentiment_extreme'
export type MarketTraceSeverity = 'low' | 'medium' | 'high'

export interface MarketTraceCausalNode {
  stage: MarketTraceCausalStage
  claim: string
  evidence_ids?: unknown
}

export interface MarketTraceCausalChain {
  nodes: MarketTraceCausalNode[]
}

export interface MarketTraceCandidateExplanation {
  id: string
  category: MarketTraceCandidateCategory
  status: MarketTraceCandidateStatus
  verdict: string
  chain?: MarketTraceCausalChain | null
  supporting_evidence_ids?: unknown
  counter_evidence_ids?: unknown
}

export interface MarketTraceSectorHit {
  sector: string
  morning_direction: string
  actual_direction: string
  result: 'hit' | 'miss'
  deviation_note?: string
}

export interface MarketTraceEventHit {
  event_title: string
  morning_direction: string
  actual_impact: string
  result: 'hit' | 'miss' | 'unverifiable'
  note?: string
}

export interface MarketTracePredictionValidation {
  status: 'hit' | 'partial' | 'miss' | 'no_forecast'
  sector_hits?: MarketTraceSectorHit[]
  event_hits?: MarketTraceEventHit[]
  overall_note?: string
}

export interface MarketTracePredictionHorizon {
  horizon: 'short' | 'mid' | 'long'
  /** 基准走势短语（4~6 字，如 恐慌出清为主；2026-09-03 起新数据携带） */
  label?: string
  remaining_estimate: string
  phase: 'building' | 'peaking' | 'decaying' | 'returning'
  direction: 'bullish' | 'bearish' | 'neutral'
  target: string
  metric_projection: string
  confidence: 'high' | 'medium' | 'low'
}

export interface MarketTracePredictionRisk {
  factor: string
  invalidation: string
}

/** 演化路径单步（B2 结构化；label=档位标签 短/中/长，text=该档演化描述） */
export interface MarketTracePredictionStep {
  label: string
  text: string
}

/** 条件锚点（Spec A：验证锚点，direction 自挂，不依赖 horizons[].direction） */
export interface MarketTracePredictionAnchor {
  horizon: 'short' | 'mid' | 'long'
  threshold?: string
  metric?: string
  direction?: 'bullish' | 'bearish' | 'neutral'
}

/** 条件化预判单条（Spec A：condition + scenario + anchor） */
export interface MarketTracePredictionCondition {
  condition: string
  /** 路径短语名（两段式“状态 · 走势”，2026-09-03 起新数据携带）；旧记录无 */
  label?: string
  scenario: string
  anchor?: MarketTracePredictionAnchor
  /** 简洁展示用关键词（2026-09-02 起新数据携带：1~2 个，单条 ≤10 字）；旧记录无 */
  keywords?: string[]
}

export interface MarketTracePrediction {
  schema_version?: string
  prediction_status: 'confirmed' | 'hypothesis' | 'insufficient'
  horizons?: MarketTracePredictionHorizon[]
  /** 条件化预判（Spec A §3.1；2.0 旧记录缺失） */
  conditions?: MarketTracePredictionCondition[]
  evolution_narrative?: string
  /** 结构化演化步骤（前端时间轴渲染）；旧记录可能缺失 */
  evolution_steps?: MarketTracePredictionStep[]
  risks?: MarketTracePredictionRisk[]
  evidence_ids?: unknown
  attribution_summary?: string | null
}

export interface MarketTraceTrace {
  schema_version?: string
  attribution_status?: MarketTraceAttributionStatus
  candidates?: MarketTraceCandidateExplanation[]
  primary_chain_id?: string | null
  alternative_chain_id?: string | null
  confidence?: MarketTraceConfidence
  unresolved_questions?: unknown
  /** 综合主因的一句话结论（30-40 字），供晚报页异象卡片直接展示；旧报告可能缺失 */
  attribution_summary?: string | null
  prediction_validation?: MarketTracePredictionValidation | null
  /** 影响持续性预判（B2 预测能力）；旧报告可能缺失 */
  prediction?: MarketTracePrediction | null
}

export interface MarketTraceDetectedPhenomenon {
  kind?: MarketTracePhenomenonKind
  summary?: string
  severity?: MarketTraceSeverity
  fact_ids?: unknown
  tags?: unknown
}

export interface MarketTracePhenomenonDiscovery {
  status?: 'detected' | 'no_phenomenon' | 'insufficient_data'
  primary?: MarketTraceDetectedPhenomenon | null
}

export interface MarketTraceSectorItem {
  name?: unknown
  pct_change?: unknown
  net_amount?: unknown
}

export interface MarketTraceAShareSectors {
  top_gainers?: MarketTraceSectorItem[]
  top_losers?: MarketTraceSectorItem[]
  top_inflows?: MarketTraceSectorItem[]
  top_outflows?: MarketTraceSectorItem[]
}

export interface MarketTraceAShare {
  indexes?: unknown
  breadth?: unknown
  turnover?: unknown
  limits?: unknown
  main_force?: unknown
  sectors?: MarketTraceAShareSectors
}

export interface MarketTraceSourceRecord {
  source_id?: string
  kind?: 'market_fact' | 'event_evidence'
  provider?: string
  title?: string
  content?: string
  url?: string | null
  occurred_at?: string | null
  captured_at?: string
  source_level?: 'primary' | 'reporting' | 'market_data'
}

export interface MarketTraceSnapshot {
  snapshot_id?: string
  trade_date?: string
  captured_at?: string
  a_share?: MarketTraceAShare
  sources?: Record<string, MarketTraceSourceRecord>
  missing_fields?: unknown
  phenomenon_discovery?: MarketTracePhenomenonDiscovery
}

export interface MarketTraceArtifact {
  snapshot?: MarketTraceSnapshot
  trace?: MarketTraceTrace
}

export interface MarketTraceReviewRecord {
  report_type: string
  report_date: string
  status?: string
  data_source?: string | null
  created_at?: string
  content: {
    schema_version?: string
    snapshot_id?: string
    display_report?: MarketTraceReviewDisplayReport
    market_trace?: MarketTraceArtifact
  }
}

export interface BriefingData {
  date: string
  title: string
  kind: 'market_fact' | 'event_evidence'
  provider: string
}

/** 异动分析报告 DB 记录（GET /api/agent/report/alert/:symbol/:date 返回） */
export interface AlertReportRecord {
  id?: string
  report_type: string
  report_date: string
  status?: string
  data_source?: string | null
  created_at?: string
  content: {
    symbol?: string
    display_report?: {
      summary?: string
      impact?: string
      keywords?: string[]
      details?: string
      stocks?: string[]
      risks?: string[]
    }
    podcast_brief?: string
  }
}

/** 深度分析报告 DB 记录（GET /api/agent/report/chat/:reportId 返回；不存在/非本人/过期 → null） */
export interface ChatAnalysisReport {
  /** API 返回的数据库主键（后端 BIGSERIAL 归一为 Number，兼容旧字符串格式） */
  id: string | number
  report_type: string
  report_date: string
  status?: string
  data_source?: string | null
  created_at?: string
  content: {
    display_report?: {
      summary?: string
      details?: string
      stocks?: string[]
      risks?: string[]
    }
    schema_version?: string
  }
}

export type BriefType = 'morning' | 'evening'

/** 午间报报告 DB 记录（GET /api/agent/report/midday/:date 返回；方案 A 契约） */
export interface MiddayReportRecord {
  id?: string | number
  report_type: string
  report_date: string
  status?: string
  data_source?: string | null
  created_at?: string
  content: {
    display_report?: {
      summary?: string
      details?: string
      stocks?: string[]
      risks?: string[]
      sections?: Array<{
        title?: string
        conclusion?: string
        opportunities?: string[]
      }>
    }
    podcast_brief?: string
    schema_version?: string
    /** 方案 A：音频回填到同一份 midday 报告的 content.audio_path；未生成音频时缺失/null */
    audio_path?: string | null
  }
}
export const PUBLIC_REPORT_INTENTS = ['morning', 'wind_leader', 'hot_burst', 'trend_score', 'review'] as const
export type PublicReportIntent = typeof PUBLIC_REPORT_INTENTS[number]

export function isPublicReportIntent(intent: string): intent is PublicReportIntent {
  return (PUBLIC_REPORT_INTENTS as readonly string[]).includes(intent)
}

export interface AdvisorSubquestionTrace {
  intent: string
  reports: Record<string, unknown>[]
  sources: Record<string, unknown>[]
  as_of: string | null
  missing_sources: string[]
  degraded: boolean
}

export interface BriefEvidence {
  report_type: string
  id: string
  data_source: string
  created_at: string
}

export interface BriefItem {
  title: string
  conclusion: string
  evidence: BriefEvidence[]
  as_of: string
  confidence: string
  uncertainty: string | string[]
}

export interface BriefV1 {
  schema_version: 'brief.v1'
  brief_type: BriefType
  as_of: string
  items: BriefItem[]
  degraded: boolean
  missing_sources: string[]
}

export interface BroadcastSourceBrief {
  /** API 返回的数据库主键通常为 number，兼容旧字符串格式。 */
  id: string | number
  report_type: `brief_${BriefType}`
  report_date: string
  as_of: string
}

export interface BroadcastDialogueLine {
  role: 'host' | 'analyst'
  content: string
}

export interface BroadcastV1 {
  schema_version: 'broadcast.v1'
  brief_type: BriefType
  source_brief: BroadcastSourceBrief
  degraded: boolean
  missing_sources: string[]
  dialogue: BroadcastDialogueLine[]
  audio_path: string | null
}

/** 节奏大师（report_type=rhythm_master，契约 #6：顶层 target_date/basis_date/refresh_slot） */
export interface RhythmEvent {
  date: string
  type: 'delivery' | 'earnings' | 'seed' | 'macro'
  title: string
  importance: 'high' | 'medium' | 'low'
  source: 'L1' | 'L2' | 'L3' | 'L4'
  event_time?: string | null
  result?: string | null
  /** publicRouter 网格行可含 `{overflow:N}` 占位条目（无 date/type/title/importance），本字段承载其溢出计数（控制器裁决①） */
  overflow?: number
}
export interface RhythmPositionAction {
  direction: 'add' | 'reduce' | 'hold'
  /** 文案单位是「档」不是「成」（+2 档 / -1 档 / 维持 / 闸门未解除，暂不加） */
  change: string
  band?: RhythmPositionBand | null
  /** 本卡 position_index（缺失 = 旧报告 → 整组退化为旧静态文案） */
  from_index?: number | null
  /** 目标档位，clamp(from + delta, 0, 4) */
  to_index?: number | null
  /** 闸门命中时 bullish 被压制：to_index == from_index 且 change 为「闸门未解除，暂不加」 */
  blocked_by_gate?: boolean
}
export interface RhythmAnchor {
  metric: 'index_close' | 'close' | 'high' | 'low'
  threshold: string
  direction: 'bullish' | 'bearish' | 'neutral'
}
export interface RhythmBranch {
  condition: {
    kind: 'interval' | 'enum'
    indicator: string
    lo?: number | null
    hi?: number | null
    unit?: string
    label?: string
    value?: string
  }
  position_action?: RhythmPositionAction
  anchor?: RhythmAnchor
  touch_strength?: number | null
  conclusion: { direction: 'bullish' | 'bearish' | 'neutral'; range?: string; validity: number; note?: string }
  event_ref?: { event_date: string; title: string }
}
/**
 * 仓位推导账本项（`position_ledger.items`，2026-11 溯源/变奏唯一真相源）。
 * status 语义：blocking 正在压低档位 / neutral 有数据无影响 / supporting 抬高档位 /
 * **missing 数据不可用（不得当作 neutral，前端须显式标注「数据不可用」而非隐藏该行）**。
 */
export type RhythmLedgerItemKey = 'trend' | 'mainline' | 'event' | 'breadth' | 'retreat' | 'market_state'
export type RhythmLedgerItemStatus = 'blocking' | 'neutral' | 'supporting' | 'missing'
export interface RhythmLedgerItem {
  key: RhythmLedgerItemKey
  /** 原生数值文案（例 `3590.00 / ma20 3620.00`），前端原样展示不改写 */
  value_text: string
  /** 判定结论（例 `闸门命中` / `未成立` / `无修正` / `中性`） */
  judgement: string
  /** 对档位的作用（例 `base→0，禁止 +1`） */
  effect: string
  status: RhythmLedgerItemStatus
}

/** 主线事实快照（`rhythm_card.mainline_snapshot`）：本卡用最新数据重算的主线，
 *  与继承账本的 `mainline_state` 可能不同（收盘定档时板块日线未更新 → unavailable，
 *  盘中补到数据后快照变 established/none）。前端只在两者不一致时用它刷新主线行文案，
 *  **不改继承仓位**（仓位仍按收盘定档结论）。 */
export interface RhythmMainlineSnapshot {
  name?: string | null
  excess?: number | null
  strength?: 'strong' | 'weak' | null
  state?: 'established' | 'none' | 'unavailable' | null
}

/** 变奏观察点候选池条目（仅 mainline 项携带，按超额降序，最多 3 个） */
export interface RhythmWatchPointCandidate {
  name: string
  /** 5 日超额收益（pct） */
  excess: number
}

/** 变奏观察点（one-at-a-time 反解，只产出当前未满足项） */
export interface RhythmWatchPoint {
  key: 'mainline' | 'gate' | 'event'
  /** 触发条件文案（Python 侧生成，含阈值，前端不拼接） */
  condition: string
  /** 当前值与差距（例 `收盘 3590.00（差 30.00 点）`），指向真实卡住的约束 */
  current_text: string
  /** 单条满足是否足以升档（双阻塞时恒 false） */
  sufficient_alone: boolean
  candidates?: RhythmWatchPointCandidate[] | null
}

/**
 * 仓位推导账本（`rhythm_card.position_ledger` / `evidence.position_ledger` 同源同值）。
 * 契约字段恒为 4 项：缺失项 `status=missing`，**不得省略键**（spec §9.3）。
 */
export interface RhythmPositionLedger {
  items: RhythmLedgerItem[]
  base_index?: number | null
  adjust?: number
  final_index?: number | null
  /** 仅指数闸门：close<ma20 且 ma5<ma10<ma20；**不可**用它代替 gate_blocked */
  gate_hit?: boolean
  /** 主线板块破位；null = 状态未知 */
  mainline_breakdown?: boolean | null
  /** K 线不足 20 根 */
  insufficient?: boolean
  /** 禁止 +1 的真实标志（gate_hit or mainline_breakdown or insufficient） */
  gate_blocked?: boolean
  mainline_state?: 'established' | 'none' | 'unavailable' | null
  watch_points?: RhythmWatchPoint[]
  ledger_version?: string
  /** 任务 5：本槽执行完现行规则后的 0–4 档位（旧报告缺省 null） */
  raw_index?: number | null
  /** 任务 5：四态上限档位（4/2/1/1；旧报告缺省 null） */
  state_cap_index?: number | null
  market_state?: RhythmMarketState | null
  capped_by_state?: boolean
}

/** 溯源文案（Python 侧 render_causality 确定性生成）：前端原样展示，禁拼接/禁推断阈值 */
export interface RhythmCausalityText {
  /** 首句（例 `两条闸门同时压到底，任一解除都不能升档`） */
  lead: string
  /** 因果行（后端限制 ≤2 条，前端再兜一次截断） */
  lines: string[]
}

/** 跨日变更里某一条约束的距离变化（与后端 DeltaGap 对齐） */
export interface RhythmDeltaGap {
  key: 'gate' | 'mainline' | 'event'
  from_gap?: number | null
  to_gap?: number | null
  unit?: string
}

/** 昨日复盘事实（仅 after_close 卡产出；up_ratio 缺失时前端省略「N% 的股票上涨」半句） */
export interface RhythmDeltaReview {
  prev_target_date: string
  prev_position_text: string
  index_pct_chg: number
  up_ratio?: number | null
}

/** 跨卡变更归因（后端 RhythmDelta 透传；契约见 spec §5.2） */
export interface RhythmDelta {
  prev: {
    target_date: string
    slot: string
    created_at?: string | null
    /** 与上一条卡相隔交易日数；>1 说明中间卡缺失 */
    lag_days?: number
    /** 严格上一条缺失，已回落取更早的 slot */
    slot_fallback?: boolean
  }
  position: { from_index?: number | null; to_index?: number | null; changed?: boolean }
  stage?: Record<string, string | null>
  /** 约束项的解决/新增/延续；后端真实取值域为 `"trend" | "mainline" | "event"`，
   *  此处用 string[] 保持宽松（前端只做展示、不做判断） */
  blocking?: { resolved?: string[]; added?: string[]; persisting?: string[] }
  gaps?: RhythmDeltaGap[]
  mainline?: {
    from_name?: string | null
    to_name?: string | null
    from_excess?: number | null
    to_excess?: number | null
    strength_changed?: boolean
  } | null
  review?: RhythmDeltaReview | null
  default_key?: 'position' | 'gate' | 'mainline' | 'event' | 'none'
  version?: string
}

/** 市场四态（任务 5）：上升 / 横盘 / 下降 / 转换中 */
export type RhythmMarketState = 'trend_up' | 'range' | 'trend_down' | 'transition'
export type RhythmMarketStateStatus = 'ok' | 'pending'

/**
 * 破局条件（rhythm_card.break_signals；任务 2 接入点一补 expected_at）。
 * 后端 BreakSignal schema 同构：direction up|down / watch 观察对象 / threshold 可核验阈值 /
 * source 来源 / expected_at 预计日期（经济日历匹配才填，无则 null → 前端显「待定」）/ evidence_date 证据日。
 */
export interface RhythmBreakSignal {
  direction: 'up' | 'down'
  watch: string
  threshold: string
  source: 'calendar' | 'indicator' | 'event'
  /** 预计时间；null/缺失 → 前端显示「待定」 */
  expected_at?: string | null
  /** 证据日（阈值来源的行情日） */
  evidence_date?: string
}

export interface RhythmMarketStateEvidence {
  status: RhythmMarketStateStatus
  state?: RhythmMarketState | null
  threshold_version?: string
  trend_anchor?: number | null
  ma_alignment?: number | null
  realized_volatility?: number | null
  volatility_percentile?: number | null
  evidence_date?: string | null
  missing?: string[]
}

export interface RhythmCard {
  /** @deprecated 2026-11 起废弃上屏：仅为未升级客户端保留，前端零引用（上色改取 position_index） */
  score?: number | null
  /** @deprecated 2026-11 起废弃上屏：仅为未升级客户端保留，前端零引用（上色改取 position_index） */
  level?: string | null
  /** 仓位档位序号 0-4（空/轻/半/重/满）；null/缺失 = 档位不可用 → 灰格 + 「仓位建议暂缺」 */
  position_index?: number | null
  position_band: { min?: number | null; max?: number | null; text: string }
  /** 档位性质（2026-11-30 新增）：reversal_probe = 反转通道解封，非主线驱动；缺失 = 旧报告 */
  position_kind?: 'trend' | 'reversal_probe' | null
  /** 基准日状态（2026-11-30 新增）：lagged = 当日 K 线未到位，档位沿用上一交易日 */
  basis_status?: 'exact' | 'lagged' | null
  /** 盘中加仓窗口信号（2026-11-30 新增）：仅 midday/tail 有值，只提示不改档位 */
  intraday_signal?: { kind: 'reversal_window_open' | 'none'; text: string | null } | null
  /** 政策催化（2026-11-30 新增）：null = 无事件或旧报告 */
  policy_catalyst?: {
    active: boolean
    hit_date?: string | null
    headline?: string | null
  } | null
  phase?: string | null
  phase_evidence?: Record<string, unknown>
  temperature_series: { date: string; score: number }[]
  /** 证据区温度因子一行（T7）：后端生成，只含数值与斜率、不含分档词；无归档则缺省/空 */
  temperature_note?: string | null
  event_window: Pick<RhythmEvent, 'date' | 'type' | 'title' | 'importance'>[]
  event_window_near_end_date?: string | null
  event_source_missing?: boolean
  event_high_hint?: string
  next_event_anchor?: { title: string; event_date: string; days_until: number; note: string; importance?: 'high' | 'medium' } | null
  conflict: boolean
  conflict_detail?: string
  branches: RhythmBranch[]
  data_missing?: string[]
  /** 仓位推导账本（2026-11 新增）：null/缺失 = 旧报告 → 溯源/变奏/折叠账本三块**整块不渲染** */
  position_ledger?: RhythmPositionLedger | null
  /** 溯源文案（2026-11 新增）：null = 只渲染变奏块与账本（ledger 存在时） */
  causality_text?: RhythmCausalityText | null
  /** 跨日变更（2026-11 新增）：null/缺失 = 无上一条卡或后端开关未开 → 不渲染变更行 */
  delta?: RhythmDelta | null
  /** 变更一句话（后端已过文案校验；缺失时前端不渲染变更行） */
  delta_narrative?: string | null
  /** 本卡主线事实快照（2026-12 接线）：与继承账本的 mainline_state 不一致时，
   *  前端用它刷新主线行文案并注明「仓位仍按收盘定档结论」，不改档位。 */
  mainline_snapshot?: RhythmMainlineSnapshot | null
  /** 任务 5：市场四态（旧报告缺失 → 走旧布局，不显示状态/破局块） */
  market_state?: RhythmMarketState | null
  market_state_evidence?: RhythmMarketStateEvidence | null
  raw_position_index?: number | null
  raw_position_text?: string | null
  final_position_index?: number | null
  final_position_text?: string | null
  state_cap_index?: number | null
  capped_by_state?: boolean
  cap_note?: string | null
  /** 破局条件（任务 2 接入点一）：expected_at 由经济日历匹配填充，缺失 = 待定 */
  break_signals?: RhythmBreakSignal[] | null
  break_signals_gap?: string | null
}
export interface RhythmMasterContent {
  /** @deprecated 节奏大师不产双层 schema（spec §5.9 登记废止 08-29 的 2.0 要求）；该槽为历史契约遗留，勿新增消费方 */
  display_report?: { summary?: string; details?: string; risks?: string[] }
  schema_version?: string
  target_date?: string
  basis_date?: string
  refresh_slot?: 'after_close' | 'morning' | 'midday'
  rhythm_card?: RhythmCard
}
export interface RhythmMasterReport {
  report_type: string
  report_date: string
  created_at?: string
  content?: RhythmMasterContent
}

/** 每日收盘基准建议仓位（rhythm_card.position_band 透传；缺失/无仓位语义 = null，前端如实展示） */
export interface RhythmPositionBand {
  min?: number | null
  max?: number | null
  text?: string
}

/** 节奏日历热力图行（契约 #7）：恒取 after_close 收盘基准；
 *  position_index（2026-11 新增）：日历上色的**唯一依据**，0-4；null/缺失 = 灰格（行缺失/沿用前值/旧数据），
 *  **禁止**回退用 level 上色（level 是情绪强度语义，当仓位用会给出错误建议）；
 *  level / score 仅为未升级客户端保留（新前端零引用）；
 *  events（2026-09-03 扩展）：该交易日 macro 事件（对外契约子集，后端恒下发，无事件 = []；前端可选以兼容旧缓存/降级） */
export interface RhythmCalendarDay {
  date: string
  refresh_slot: 'after_close'
  /** @deprecated 2026-11 起前端零引用（上色改取 position_index） */
  level: string | null
  /** @deprecated 2026-11 起前端零引用 */
  score: number | null
  /** 仓位档位序号 0-4（空/轻/半/重/满）；null/缺失 = 灰格 */
  position_index?: number | null
  basis_date: string | null
  position_band: RhythmPositionBand | null
  events?: RhythmEvent[]
}

export interface RhythmCalendarResponse {
  days: RhythmCalendarDay[]
}

/** 板块四环聚合（/api/agent/sector-insight/:date，2026-09-02）：单板块候选 */
export interface SectorInsightQuote {
  pct_change: number | null
  amount: number | null
  lead_stock: string | null
}

/** 板块溯源链单段（4 段固定语义：phenomenon → trigger → transmission → impact） */
export interface SectorInsightTraceStage {
  kind: string
  headline: string
  claims: string[]
  /** 该段证据来源；url 可点跳原文，title-only 也保留（url 缺失为 null） */
  evidence: { url: string | null; title: string | null }[]
}

export interface SectorInsightTrace {
  present: boolean
  status?: 'completed' | 'insufficient'
  summary: string | null
  sectors: string[]
  /**
   * 该板块自己的完整 4 段原因链（2026-09-18 app-api 加性透出，保源序）。
   * 展示口径：只取 3 段给用户看（触发 / 传导 / 结果←impact），`phenomenon`（现象）不展示
   * —— 与大盘主因链的 3 步同形。旧数据/无链 → 缺省不渲染。
   */
  stages?: SectorInsightTraceStage[]
}

export type SectorDirection = 'bullish' | 'bearish' | 'neutral'
export type SectorConfidence = 'high' | 'medium' | 'low'

export interface SectorInsightHorizon {
  horizon: 'short' | 'mid' | 'long'
  remaining?: string
  /** 基准走势短语（4~6 字，2026-09-03 起新数据携带） */
  label?: string
  direction?: SectorDirection
  confidence?: SectorConfidence
  /** 该档口径说明（LLM 生成；缺失即不渲染，不兜底拼装） */
  metric_projection?: string
}

export interface SectorInsightCondition {
  horizon: 'short' | 'mid' | 'long'
  direction?: SectorDirection
  condition: string
  /** 路径短语名（两段式“状态 · 走势”，2026-09-03 起新数据携带）；旧记录无 */
  label?: string
  scenario: string
  /** 简洁展示用关键词（2026-09-02 起新数据携带：1~2 个，单条 ≤10 字）；旧记录无 */
  keywords?: string[]
  /** 预判关键词（2026-09-03 起新数据携带：scenario 摘要，侧重方向+幅度，如 上探+3%~+5%）；旧记录无 */
  scenario_keywords?: string[]
  /** 该条件是否已触发（验证回填），缺省 null=待观察 */
  met?: boolean | null
}

export interface SectorInsightPrediction {
  present: boolean
  status?: 'pending' | 'verified' | 'skipped'
  dueLabel?: string | null
  verification?: 'pending' | 'hit' | 'miss'
  /** 一句话研判结论（LLM 30~40 字；洞见卡标题用；旧记录无） */
  attribution_summary?: string | null
  /** 概览方向/置信（取首档有值者），detail 在 horizons */
  direction?: SectorDirection
  confidence?: SectorConfidence
  horizons?: SectorInsightHorizon[]
  conditions?: SectorInsightCondition[]
}

/**
 * 候选来源（2026-09-18 R17 扩展 `chain_only`）：
 * - `wind_leader` 风口榜 / `review_primary` 当日大盘复盘主因 / `both` 两者皆有（以上由 sector-insight 接口下发）；
 * - `chain_only` **前端合成**：仅当日大盘归因链 children 上有、sector-insight 候选里没有的板块
 *   （链与候选口径不全时信息不丢；quote/trace/prediction 恒 null，见 `buildPrimarySectorCandidates`）。
 */
export type SectorInsightSource = 'wind_leader' | 'review_primary' | 'both' | 'chain_only'

export interface SectorInsightCandidate {
  ts_code: string
  name: string
  category: 'industry' | 'concept'
  source: SectorInsightSource
  cycle?: 'long' | 'short' | 'both' | null
  quote: SectorInsightQuote | null
  /** 仅 review_primary/both（读当日 sector_trace 报告）；wind_leader-only 与 chain_only 恒 null */
  trace: SectorInsightTrace | null
  prediction: SectorInsightPrediction | null
}

export interface SectorInsightResponse {
  date: string
  hasData: boolean
  candidates: SectorInsightCandidate[]
  /** 归一失败板块（可选，便于排查） */
  unresolved?: Array<{ name: string; source: string }>
}

export const agentApi = {
  /**
   * 发送对话消息（非流式，降级方案）
   * App 端推荐使用 WebSocket 流式，见 useStreamingChat
   */
  sendMessage(message: string, sessionId?: string, options?: { forceDeep?: boolean }) {
    // P0：user_id 改由服务端注入（app-api 验签 JWT 后覆写），客户端不再自报
    return request.post('/agent/chat/message', {
      message,
      session_id: sessionId,
      // D4：HTTP 降级路径透传 force_deep（与 WS 路径对齐，Task 1 Python 侧支持）
      ...(options?.forceDeep ? { force_deep: true } : {})
    }, {
      // 非流式降级路径跑完整 LangGraph 较慢（本地实测 ~50s），全局默认 15s 会超时 → 无回复
      timeout: 120000
    })
  },

  /** 查询用户累计 token 用量（P10 线 2 端点；JWT 拦截器自动带 token；无记录全 0） */
  getTokenUsageSummary() {
    return request.get<TokenUsageSummary>('/chat/usage/summary')
  },

  /**
   * 会话列表（P9 会话管理）：GET /api/chat/sessions
   * 鉴权由 request 拦截器自动注入 Authorization: Bearer token；失败静默返回 []
   */
  async listChatSessions(): Promise<ChatSessionMeta[]> {
    try {
      return await request.get<ChatSessionMeta[]>('/chat/sessions')
    } catch (e) {
      console.error('[agent] listChatSessions failed:', e)
      return []
    }
  },

  /** 会话元数据 upsert（P9）：POST /api/chat/sessions，fire-and-forget 静默失败 */
  async upsertChatSession(sessionId: string, question?: string): Promise<void> {
    try {
      await request.post('/chat/sessions', { session_id: sessionId, question })
    } catch (e) {
      console.error('[agent] upsertChatSession failed:', e)
    }
  },

  /** 删除会话（P9）：DELETE /api/chat/sessions/:id，fire-and-forget 静默失败 */
  async deleteChatSession(sessionId: string): Promise<void> {
    try {
      await request.delete(`/chat/sessions/${sessionId}`)
    } catch (e) {
      console.error('[agent] deleteChatSession failed:', e)
    }
  },

  /** 获取今日晨报 */
  getMorningBriefing() {
    return request.get<BriefingData>('/agent/briefing/morning')
  },

  /** 读取结构化早报/晚报，事实层仅来自已持久化 Brief。 */
  getBrief(type: BriefType, date: string) {
    return request.get<BriefV1>(`/agent/brief/${type}/${date}`)
  },

  /** 读取由对应 Brief 生成的双人播报。 */
  getBroadcast(type: BriefType, date: string) {
    return request.get<BroadcastV1>(`/agent/broadcast/${type}/${date}`)
  },

  /**
   * 统一简报出口：pre=早报 / mid=午报 / post=晚报。
   */
  async getBriefing(slot: BriefingSlot, date: string): Promise<BriefingEnvelopeV1 | null> {
    const res = await request.get<unknown>(`/agent/briefing/${slot}/${date}`)
    return normalizeBriefingEnvelope(res)
  },

  /** 生成双人对话音频 */
  // TODO: 实际端点为 Node /internal/briefing/generate-audio（需 X-Internal-Token，非公开路由），
  // 参数为 {date} 而非 {type}。需后端补充公开路由后对齐，暂保留
  generateAudio(type: 'morning' | 'evening') {
    return request.post('/agent/briefing/generate-audio', { type })
  },

  /**
   * 生成通用播报音频（单主播朗读文本）
   * 对接 Node.js 公开路由 POST /api/agent/brief/generate-podcast
   * 同一 key 的音频已存在时后端直接返回缓存，不重复合成
   */
  generatePodcast(text: string, key: string) {
    return request.post<{ audio_url: string; cached: boolean }>(
      '/agent/brief/generate-podcast',
      { text, key }
    )
  },

  /** 获取动态估值 */
  // TODO: 后端 valuation 接口尚未实现，待 Agent 落地后启用
  getValuation(symbol: string) {
    return request.get(`/agent/valuation/${symbol}`)
  },

  /** 获取事件传导链 */
  getEventChain(eventId: string) {
    return request.get(`/agent/event/${eventId}`)
  },

  /** 获取事件列表 */
  getEventList(params?: { page?: number; size?: number }) {
    return request.get('/agent/event/list', { params })
  },

  /** 获取提醒列表 */
  // TODO: 后端 alert/list 接口尚未实现，待 Agent 落地后启用
  getAlertList() {
    return request.get('/agent/alert/list')
  },

  /** 订阅异动提醒 */
  // TODO: 后端 alert/subscribe 接口尚未实现，待 Agent 落地后启用
  subscribeAlert(symbols: string[]) {
    return request.post('/agent/alert/subscribe', { symbols })
  },

  /** 注册推送 Token（App 端） */
  // TODO: 后端 push/token 接口尚未实现，待 Agent 落地后启用
  registerPushToken(token: string, provider: string) {
    return request.post('/agent/push/token', { token, provider })
  },

  /** 读取分析报告（broadcast/morning/review/wind_leader/hot_burst 等）。 */
  getReport(intent: string, date: string) {
    return request.get(`/agent/report/${intent}/${date}`)
  },

  /**
   * 读取深度分析报告详情（B2 议题 2）：GET /api/agent/report/chat/:reportId
   * 鉴权由 request 拦截器自动注入 Bearer token；不存在/非本人/过期 → data: null。
   * 拦截器语义（request.ts）：{code:0, data: report} → 解包返回 report body；
   * {code:0, data:null} → `data ?? response.data` 走右侧，返回整个信封 {code:0, data:null}。
   * 故判断信封（对象且含 code 键）→ 空态 null；否则返回值即报告体本身。
   */
  async getChatAnalysisReport(reportId: string | number): Promise<ChatAnalysisReport | null> {
    const res = await request.get<ChatAnalysisReport | { data: ChatAnalysisReport | null }>(`/agent/report/chat/${reportId}`)
    return res && typeof res === 'object' && 'code' in res ? null : (res as ChatAnalysisReport)
  },

  /**
   * 查询指定股票的异动分析报告（缓存查询）
   * 对接 Node.js 公开路由 GET /api/agent/report/alert/:symbol/:date
   * 命中缓存时直接返回 DB 中的报告，未命中返回 null（前端再走 SSE 流式分析）
   */
  getAlertReport(symbol: string, date: string) {
    return request.get<AlertReportRecord | null>(`/agent/report/alert/${symbol}/${date}`)
  },

  /** 读取大盘复盘报告。 */
  getMarketTraceReview(date: string) {
    return request.get<MarketTraceReviewRecord | null>(`/agent/report/review/${date}`)
  },

  /** 板块四环聚合（板块溯源+预判+验证 一览）：当日板块候选与各环节摘要。 */
  getSectorInsight(date: string) {
    return request.get<SectorInsightResponse>(`/agent/sector-insight/${date}`)
  },

  /** 节奏大师三时点版本读取（契约 #4）：返回 { date, versions: [{refresh_slot, created_at, content}] } */
  getRhythmMaster(date: string) {
    return request.get(`/agent/rhythm-master/${date}`)
  },

  /** 节奏日历热力图聚合（契约 #7）：最近 N 个交易日 after_close 收盘基准档位。
   *  返回 { days: [{date, refresh_slot, level, score, position_index, basis_date, position_band}] }，
   *  position_index 为日历上色唯一依据，null/缺失 → 灰格（禁止回退 level 上色；
   *  level / score 仅为未升级客户端兼容保留）；position_band 为空 = 该日无仓位语义（如实展示，不伪造）。 */
  getRhythmMasterCalendar(days = 60, naturalDays = 0) {
    return request.get<RhythmCalendarResponse>('/agent/rhythm-master/calendar', {
      params: naturalDays > 0 ? { naturalDays } : { days },
    })
  },

  /**
   * 交易日历：严格早于 date 的前一个交易日（YYYY-MM-DD）。
   * 前端"前一天/后一天"跳档时跳过周末/法定节假日。
   */
  getPreviousTradingDay(date: string) {
    return request.get<string>('/agent/trading-calendar/previous', { params: { date } })
  },

  /** 交易日历：严格晚于 date 的下一个交易日（YYYY-MM-DD）。 */
  getNextTradingDay(date: string) {
    return request.get<string>('/agent/trading-calendar/next', { params: { date } })
  },

  /** 交易日历：截至 date 最近 count 个交易日（YYYY-MM-DD 数组，含当天若当天为交易日）。 */
  getRecentTradingDays(date: string, count = 3) {
    return request.get<string[]>('/agent/trading-calendar/recent', { params: { date, count } })
  },

  /** 异动提醒 AI 解读 SSE 流 URL（不走 request 拦截器，直接拼接） */
  getAlertBriefingUrl(symbol: string, cycle: string = '') {
    const base = API_BASE_URL
    let url = `${base}/agent/briefing/alert?symbol=${encodeURIComponent(symbol)}`
    if (cycle) url += `&cycle=${encodeURIComponent(cycle)}`
    return url
  },

  /**
   * 会话维度用量聚合（P10 线 6）：GET /api/chat/usage/sessions
   * 鉴权由 request 拦截器自动注入 Authorization: Bearer token；失败静默返回空 items
   * （用量缺失只影响列表徽标，不影响会话列表主功能——与 listChatSessions 同模式）。
   */
  async getChatSessionUsage(): Promise<{ items: SessionUsageItem[] }> {
    try {
      return await request.get<{ items: SessionUsageItem[] }>('/chat/usage/sessions')
    } catch (e) {
      console.error('[agent] getChatSessionUsage failed:', e)
      return { items: [] }
    }
  }
}

/**
 * 创建 WebSocket 连接（App 端推荐）
 * 用于：实时行情推送、异动提醒、对话流式输出
 */
export function createWebSocket() {
  const token = uni.getStorageSync('token')
  const url = `${WS_BASE_URL}?token=${token}`
  return uni.connectSocket({
    url,
    success: () => console.log('[WS] connecting...'),
    fail: (err) => console.error('[WS] connect failed:', err)
  })
}

/**
 * 创建 Agent Python 后端 WebSocket 连接（用于 AI 对话流式 + 进度反馈）
 * 连接地址: {AGENT_WS_BASE_URL}/chat
 */
export function createAgentWebSocket() {
  // P0：WS 握手鉴权（uni-app 小程序端 WS 不能自定义 header，走 query——与 createWebSocket 同模式）
  const token = uni.getStorageSync('token')
  const url = `${AGENT_WS_BASE_URL}/chat?token=${token || ''}`
  return uni.connectSocket({
    url,
    success: () => console.log('[AgentWS] connecting...'),
    fail: (err) => console.error('[AgentWS] connect failed:', err)
  })
}
