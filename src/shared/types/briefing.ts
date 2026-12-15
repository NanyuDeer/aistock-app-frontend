/**
 * 早/午/晚报统一出口 briefing.v1 的前端类型。
 * 只描述出口信封，不描述生成过程。
 */

export type BriefingSlot = 'pre' | 'mid' | 'post'
export type BriefingReportType = 'morning' | 'midday' | 'evening'

export interface BriefingTag {
  text: string
  type?: 'stock' | 'sector'
}

export interface BriefingHighlight {
  label: string
  title?: string
  conclusion: string
  tags: BriefingTag[]
}

export interface BriefingSection {
  id: string
  title: string
  conclusion: string
  source: string | null
  tags: BriefingTag[]
  opportunities?: string[]
  risks?: string[]
  claim_ids: string[]
  judgment_id: string | null
  is_headline: boolean
}

export interface BriefingDisplayReport {
  summary: string
  highlight: BriefingHighlight | null
  sections: BriefingSection[]
  risks: string[]
}

export interface BriefingIndexPerf {
  name: string
  close: number | null
  pct_change: number | null
}

export interface BriefingSectorPerf {
  name: string
  pct_change: number | null
}

export interface BriefingBreadth {
  advance_count: number | null
  decline_count: number | null
  flat_count: number | null
}

/** 晚报专属区块：异象判定 + 大盘/板块行情（后端只读投影）。 */
export interface BriefingEveningExtras {
  has_anomaly: boolean
  anomaly_conclusion: string | null
  indexes: BriefingIndexPerf[]
  breadth: BriefingBreadth | null
  sector_ranking: {
    top_gainers: BriefingSectorPerf[]
    top_losers: BriefingSectorPerf[]
  }
}

/** 结构化判断（当前仅午报产出；晨/晚报缺失）。 */
export interface MiddayJudgment {
  primary_cause: string | null
  confidence: string
  key_drivers: string[]
  market_view?: string
  next_steps?: string[]
  opportunities?: string[]
  risks?: string[]
}

export interface BriefingEnvelopeV1 {
  schema_version: 'briefing.v1'
  report_type: BriefingReportType
  slot: BriefingSlot
  date: string
  as_of: string
  display_report: BriefingDisplayReport
  podcast_brief: unknown
  audio_path: string | null
  judgment_ids: string[]
  /** 仅晚报（post）有值；晨报/午报为 null。 */
  evening_extras: BriefingEveningExtras | null
  /** 结构化判断；旧报告/晨晚报可能缺失，视为无判断。 */
  judgment?: MiddayJudgment | null
}
