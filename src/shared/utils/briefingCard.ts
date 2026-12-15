/**
 * briefing.v1 信封 → 首页「今日专属」卡片视图模型。
 *
 * 只做展示投影，不依赖 Vue，便于单测；信封仍是唯一数据源。
 */
import type {
  BriefingEnvelopeV1,
  BriefingReportType,
  BriefingSlot,
} from '@/shared/types/briefing'
import { addCalendarDays } from './tradingTime'

export interface BriefingCardModel {
  slot: BriefingSlot
  reportType: BriefingReportType
  /** 实际命中的报告日期（可能因回退早于请求日期）。 */
  date: string
  summary: string
  tags: string[]
  /** 可展示的洞见条数，不含头条。 */
  clueCount: number
}

export type BriefingFetcher = (
  slot: BriefingSlot,
  date: string,
) => Promise<BriefingEnvelopeV1 | null>

export type BriefingFallbackOutcome =
  | { kind: 'ready'; envelope: BriefingEnvelopeV1; date: string; offset: number }
  | { kind: 'empty' }
  | { kind: 'error' }

/** 后端在归因结论无归因时使用的降级文案，不能当作关键词标签。 */
const DEGRADED_SUMMARY = /证据不足|未确认主因|暂无明确主因/
/** 摘要拆词分隔符：与旧首页卡口径保持一致。 */
const TAG_SPLIT = /[，,、+。！!？?]/

function splitSummaryTags(summary: string): string[] {
  return summary
    .split(TAG_SPLIT)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 15)
    .slice(0, 3)
    .map((item) => (item.length > 12 ? `${item.slice(0, 12)}…` : item))
}

/** 结构化判断的关键驱动 → 标签：去空、去重、最多 3 条，超 12 字截断加省略号。 */
function judgmentTags(keyDrivers: string[] | undefined): string[] {
  const unique = (keyDrivers ?? [])
    .map((item) => item.trim())
    .filter((item, index, list) => item.length > 0 && list.indexOf(item) === index)
  return unique
    .slice(0, 3)
    .map((item) => (item.length > 12 ? `${item.slice(0, 12)}…` : item))
}

export function toBriefingCardModel(envelope: BriefingEnvelopeV1): BriefingCardModel {
  const report = envelope.display_report
  const summary = report.summary
  const highlightTags = (report.highlight?.tags ?? [])
    .map((tag) => tag.text)
    .filter(Boolean)

  const drivers = judgmentTags(envelope.judgment?.key_drivers)
  const tags = DEGRADED_SUMMARY.test(summary)
    ? []
    : drivers.length
      ? drivers
      : highlightTags.length
        ? highlightTags.slice(0, 3)
        : splitSummaryTags(summary)

  return {
    slot: envelope.slot,
    reportType: envelope.report_type,
    date: envelope.date,
    summary,
    tags,
    clueCount: report.sections.filter((section) => !section.is_headline).length,
  }
}

/**
 * 当日无报告时向前回退，最多 maxDays 个自然日。
 * 单日异常不中断回退；全部异常才返回 error。
 */
export async function fetchBriefingWithFallback(
  fetcher: BriefingFetcher,
  slot: BriefingSlot,
  startDate: string,
  maxDays = 7,
): Promise<BriefingFallbackOutcome> {
  let hadError = false

  for (let offset = 0; offset <= maxDays; offset++) {
    const date = offset === 0 ? startDate : addCalendarDays(startDate, -offset)
    try {
      const envelope = await fetcher(slot, date)
      if (envelope) {
        return { kind: 'ready', envelope, date, offset }
      }
    } catch {
      hadError = true
    }
  }

  return hadError ? { kind: 'error' } : { kind: 'empty' }
}
