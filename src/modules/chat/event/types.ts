/**
 * 事件传导模块 - 统一类型定义
 *
 * 所有数据结构集中定义，组件、composable、API 统一引用。
 * 保证后续 Agent 接口返回结构可以直接复用。
 */

// ==================== 基础枚举 ====================

/** 事件类型 */
export type EventType =
  | '产业政策'
  | '地缘政治'
  | '技术突破'
  | '市场动态'
  | '监管变化'
  | '公司公告'

/** 市场情绪方向 */
export type MarketSentiment = 'bullish' | 'bearish' | 'neutral'

/** 图谱节点类型 */
export type GraphNodeType = 'event' | 'core' | 'upstream' | 'downstream'

/** 驱动/热搜分类 */
export type EventCategory = 'driving' | 'hot'

// ==================== 事件列表 ====================

/** 前端展示专用：行业影响摘要（后端 chain_summary 生成，impactStrength 降序 Top5） */
export interface ChainSummary {
  /** 行业名称 */
  industry: string
  /** 影响方向 */
  direction: string
  /** 影响强度 0-1 */
  impactStrength: number
  /** AI 推理原因（可选） */
  reason?: string
}

/** 受影响的行业（列表页与详情页通用） */
export interface AffectedIndustry {
  /** 行业名称 */
  name: string
  /** 影响等级 1-5 */
  impactLevel: number
  /** 市场情绪 */
  sentiment: MarketSentiment
  /** 影响强度 0-1（详情页传导链强度柱用） */
  impactStrength: number
  /** 影响幅度百分比（如 +8.5 或 -3.2） */
  impactPercentage: number
  /** AI 推理原因 */
  reason: string
}

// ==================== 事件影响存活度（Impact Vitality） ====================

/**
 * 存活度分档（与后端 EventImpactVitalityService.ImpactStatus 一致）：
 * - alive/fading/expired：有可观测行业且能算分
 * - no_observation：行业映射不到板块 / 无观测日（vitality=null，前端不渲染）
 */
export type ImpactVitalityStatus = 'alive' | 'fading' | 'expired' | 'no_observation'

/**
 * 事件影响存活度（后端 annotation-only 标注：只标注、不排序、不过滤）。
 * score=null 表示 no_observation；无数据时后端返回 null（前端整个不渲染）。
 */
export interface ImpactVitality {
  /** 存活度得分 0-1；no_observation 时为 null */
  score: number | null
  /** 分档 */
  status: ImpactVitalityStatus
  /** 计算统计日 YYYY-MM-DD */
  statDate: string
}

/** 事件列表项 */
export interface EventItem {
  /** 事件唯一标识 */
  eventId: string
  /** 事件标题 */
  title: string
  /** 发布时间 yyyy-MM-dd HH:mm */
  publishTime: string
  /** 来源 */
  source: string
  /** 来源名称（Agent 生成的媒体名，如搜狐/财联社；可为空回退 URL 解析） */
  sourceName?: string
  /** 来源信息（用于展示） */
  sourceInfo?: {
    name: string
    url?: string
  }
  /** 关联新闻ID */
  newsId?: string
  /** 内容预览（可选） */
  contentPreview?: string
  /** 事件类型 */
  eventType: EventType
  /** 重要性评分 1-5（由 chain 最大 impactStrength 映射；无有效评分时为 undefined，前端隐藏星级） */
  importance?: number
  /** 受影响的行业列表 */
  affectedIndustries: AffectedIndustry[]
  /** 前端展示专用：行业影响摘要（列表接口直出，旧数据缺失） */
  chain_summary?: ChainSummary[]
  /** AI 摘要（≤40字） */
  aiSummary: string
  /** 是否已关注 */
  isFollowed: boolean
  /** Global Importance 排名（1=当前焦点，2=持续影响，无则 null） */
  globalImportanceRank?: number | null
  /** Global Importance 方向（bullish/bearish/mixed，无则 null） */
  globalImportanceDirection?: string | null
  /** Global Importance 级别（critical/important/notable，无则 null） */
  globalImportanceLevel?: string | null
  /** 事件影响存活度（后端 annotation-only 标注；无数据时为 null，前端不渲染） */
  impactVitality?: ImpactVitality | null
}

/** 事件列表 API 响应 */
export interface EventListResponse {
  /** 事件列表 */
  events: EventItem[]
  /** 总条数 */
  total: number
  /** 当前页码 */
  page: number
  /** 每页条数 */
  pageSize: number
  /** 是否有更多数据 */
  hasMore: boolean
}

// ==================== 产业链图谱 ====================

/** 图谱节点位置 */
export interface GraphPosition {
  x: number
  y: number
}

/** 图谱节点 */
export interface GraphNode {
  /** 节点唯一标识 */
  nodeId: string
  /** 节点名称 */
  name: string
  /** 节点类型 */
  type: GraphNodeType
  /** 节点坐标 */
  position: GraphPosition
}

/** 图谱连线 */
export interface GraphConnection {
  /** 起始节点ID */
  fromNodeId: string
  /** 目标节点ID */
  toNodeId: string
  /** 传导强度 0-1 */
  strength: number
}

/** 产业链图谱数据 */
export interface EventGraph {
  /** 节点列表 */
  nodes: GraphNode[]
  /** 连线列表 */
  connections: GraphConnection[]
  /** 图谱状态：empty=chain 为空（前端展示降级，不渲染空白图） */
  status?: 'empty'
}

// ==================== AI 影响传导分析 ====================

/** 传导变量 */
export interface TransmissionVariable {
  name: string
  direction: 'bullish' | 'bearish' | 'neutral'
  strength: number
  explanation: string
}

/** 核心行业 */
export interface CoreIndustry {
  name: string
  impact: string
  reason: string
}

/** 产业链传导环节 */
export interface TransmissionChainNode {
  industry: string
  relation: string
  level: number
  direction: 'bullish' | 'bearish' | 'neutral'
  impactStrength: number
  reason: string
}

/** AI 影响传导分析 */
export interface TransmissionAnalysis {
  eventId: string
  mechanism: string
  variables: TransmissionVariable[]
  coreIndustry: CoreIndustry
  chain: TransmissionChainNode[]
}

// ==================== 历史事件 ====================

/** 历史相似事件 */
export interface HistoryEvent {
  /** 历史事件ID */
  historyId: string
  /** 年份 */
  year: string
  /** 事件标题 */
  title: string
  /** 事件类型 */
  eventType: EventType
  /** 市场情绪方向 */
  sentiment: MarketSentiment
  /** 影响行业变化 */
  industryChange: string
  /** 行业指数变化百分比 */
  changePercentage: number
}

// ==================== 事件理解 ====================

/** 核心变化 */
export interface CoreChange {
  variable: string
  before: string
  after: string
}

/** AI 事件理解 */
export interface EventUnderstanding {
  summary: string
  coreChanges: CoreChange[]
}

// ==================== 投资总结 ====================

export interface FocusIndustry {
  name: string
  direction: 'positive' | 'negative'
  reason: string
}

export interface InvestmentSummary {
  id: string
  conclusion: string
  keyPoints: string[]
  focusIndustries: FocusIndustry[]
  opportunities: string[]
  risks: string[]
  rating: 'positive' | 'neutral' | 'negative'
}

/** 结构化事件判断：反证 / 置信度（旧报告可能缺失）。 */
export interface EventJudgment {
  primary_cause: string | null
  confidence: string
  counter_points: string[]
  counter_note: string
}

// ==================== 事件详情 ====================

/** 事件详情 API 响应 */
export interface EventDetailResponse {
  /** 事件ID */
  eventId: string
  /** 事件基本信息 */
  event: EventItem
  /** 产业链图谱 */
  graph: EventGraph
  /** 历史相似事件 */
  historyEvents: HistoryEvent[]
  /** AI 影响传导分析 */
  transmissionAnalysis?: TransmissionAnalysis
  /** AI 事件理解 */
  eventUnderstanding?: EventUnderstanding
  /** AI 投资总结 */
  investmentSummary?: InvestmentSummary
  /** 结构化事件判断（反证/置信度）；旧报告缺失时为 null */
  eventJudgment?: EventJudgment | null
}

// ==================== API 请求参数 ====================

/** 事件列表请求参数 */
export interface EventListParams {
  /** 页码，从 1 开始 */
  page?: number
  /** 每页条数，默认 10 */
  pageSize?: number
  /** 分类筛选 */
  type?: EventCategory
  /** 事件类型筛选 */
  eventType?: EventType
  /** 只显示已关注 */
  followedOnly?: boolean
}

// ==================== 新闻原文 ====================

/** 新闻原文 */
export interface NewsArticle {
  /** 新闻ID */
  id: string
  /** 新闻标题 */
  title: string
  /** 新闻来源 */
  source: string
  /** 发布时间 */
  publishTime: string
  /** 新闻正文（≥500字） */
  content: string
  /** 关联事件ID */
  relatedEventId: string
}

// ==================== Agent 未来输出结构（预留） ====================

/** AI分析步骤（Agent流式输出格式） */
export interface AgentAnalysisStep {
  /** 步骤类型 */
  type: 'impact' | 'transmission' | 'industry' | 'factor' | 'history'
  /** 步骤标题 */
  title: string
  /** 步骤数据（当前阶段使用 EventDetailResponse 各字段，未来由 Agent 输出） */
  data: Record<string, unknown>
}

/** AI Agent 完整分析报告 */
export interface AgentAnalysisReport {
  /** 分析步骤列表 */
  analysisSteps: AgentAnalysisStep[]
  /** AI 最终观点总结 */
  summary: {
    /** 综合判断 */
    viewpoint: string
    /** 关注方向 */
    focusDirection?: string
    /** 风险提示 */
    risk: string
  }
}

// ==================== Global Importance ====================

/** Global Importance 方向（后端原始枚举） */
export type GiDirection = 'bullish' | 'bearish' | 'mixed'

/** Global Importance 重要性等级（后端原始枚举） */
export type GiImportanceLevel = 'critical' | 'important' | 'notable'

/** Global Importance 单个事件（后端原始结构） */
export interface GiEvent {
  event_id: string
  direction: GiDirection
  importance_level: GiImportanceLevel
  reason: string
  rank: number
}

/** 前端展示方向 */
export type FocusDirection = 'positive' | 'negative' | 'mixed'

/** 前端展示重要性 */
export type FocusImportance = 'major' | 'normal'

/** 榜单类型 */
export type FocusEventType = 'current_focus' | 'ongoing_significant'

/** Global Importance 前端展示模型 */
export interface FocusEventViewModel {
  type: FocusEventType
  eventId: string
  title: string
  summary: string
  direction: FocusDirection
  importance: FocusImportance
  selectionReason: string
  industries: string[]
  /** 影响行业完整对象（含涨跌方向，供顶部卡片箭头/颜色展示） */
  affectedIndustries?: AffectedIndustry[]
  /** 来源信息（含原文 URL，供标题跳转原文） */
  sourceInfo?: {
    name: string
    url?: string
  }
}

// ==================== 重大事件时间线（GET /api/agent/event/timeline） ====================

/** 时间线事件状态 — 与后端枚举一致 */
export type EventTimelineStatus = 'scheduled' | 'upcoming' | 'ongoing' | 'occurred'

/** 时间线事件项 */
export interface EventTimelineItem {
  /** 事件唯一标识 */
  eventId: string
  /** 事件标题 */
  title: string
  /** 事件摘要（可能为空串） */
  summary: string
  /** 事件开始时间（ISO 带时区字符串） */
  eventStartTime: string
  /** 事件结束时间（可能为 null） */
  eventEndTime: string | null
  /** 事件状态 */
  eventStatus: EventTimelineStatus
  /** 来源类型 */
  sourceType: string
  /** 时间来源 */
  timeSource: string
  /** 时间置信度 0-1（可能为 null） */
  timeConfidence: number | null
  /** 源事件 ID（可能为 null） */
  sourceEventId: string | null
  /** 后端算好的上海时区日期，**前端必须用它做日期分组键，禁止自行时区换算** */
  date: string
  /** 影响板块（已按 impactStrength 降序，展示层只取最核心 1 个紧跟标题文字末尾；可能为空 []，空则不渲染） */
  impactSectors: string[]
}

/** 时间线查询参数（全部可选） */
export interface EventTimelineQuery {
  /** 起始日期 YYYY-MM-DD */
  dateFrom?: string
  /** 结束日期 YYYY-MM-DD */
  dateTo?: string
  /** 事件状态筛选 */
  status?: EventTimelineStatus
  /** 排序方向 asc|desc，默认 asc */
  order?: 'asc' | 'desc'
  /** 页码，默认 1 */
  page?: number
  /** 每页条数，默认 20，上限 100 */
  pageSize?: number
}

/** 时间线 API 响应 */
export interface EventTimelineResponse {
  items: EventTimelineItem[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

// ==================== 时间线统一行视图模型 ====================

/**
 * 时间线统一行视图模型 —— 实体源（GET /timeline，未来段）与事件传导历史源
 * （GET /agent/event/list，历史段）合并后的展示行。两源合并后由页面按 date 分组。
 *
 * 历史段（date ≤ 今天）：事件传导列表中 **重要性 ≥4 且非纯行情** 的事件；
 * 实体源只保留未来段（date > 今天）。分组/排序在页面按 `date` + `eventStartTime.localeCompare`。
 */
export interface TimelineRow {
  /** 事件唯一标识（点击跳详情用） */
  eventId: string
  /** 日期分组键 YYYY-MM-DD（历史行 = publishTime 前 10 位；未来行 = 后端 date） */
  date: string
  /** 组内排序时间（完整时间戳，保证同日顺序稳定）：历史行填 publishTime，未来行用 eventStartTime */
  eventStartTime: string
  /** 事件标题 */
  title: string
  /** 摘要（历史行恒为空串 → 页面不渲染摘要；未来行保留原摘要） */
  summary: string
  /** 展示的最核心行业名（chain_summary[0].industry）；缺失 → null（不渲染胶囊） */
  sectorName: string | null
  /** 行业方向（chain_summary[0].direction 归一）；缺失 → null */
  sectorDirection: 'bullish' | 'bearish' | 'neutral' | null
  /** 是否进了当日 GI 双榜单（globalImportanceRank != null → 历史行标题加粗；未来行恒 false） */
  isGi: boolean
  /** 事件星级（1~5，由传导 chain 最大 impactStrength 映射；历史行保留，未来行恒 null）——
   * importance===5 或 isGi → 时间线「重大」徽标 + 标题加粗 */
  importance: number | null
  /** 是否为未来行（未来行就地展开；历史行点击恒跳详情页） */
  isFuture: boolean
  /** 是否为「自选股预计披露财报」行（展示「财报」徽标；点击跳个股详情，不展开） */
  isDisclosure?: boolean
  /** 财报行专用：个股代码（点击跳个股详情用） */
  stockSymbol?: string
}
