/**
 * 交易复盘（review_rerun）展示映射纯函数。
 *
 * 页面只做渲染；状态/主因/现象的中文映射放这里，便于单测锁定文案与空值语义。
 */
import type { ReviewRerunItem } from '@/shared/api/modules/review'

const STATUS_LABELS: Record<string, string> = {
  confirmed: '已确认',
  hypothesis: '假设',
  insufficient: '证据不足',
  not_applicable: '不适用',
}

const PRIMARY_LABELS: Record<string, string> = {
  global_risk_liquidity: '全球风险 / 流动性',
  domestic_macro_policy: '国内宏观 / 政策',
  industry_technology_supply: '产业 / 技术供给',
  market_positioning_liquidity: '市场定位 / 流动性',
  custom: '自定义',
}

export function statusText(status: string | null | undefined): string {
  if (!status) return '未知'
  return STATUS_LABELS[status] || status
}

export function primaryText(primary: string | null | undefined): string {
  if (!primary) return '主因未确认'
  return PRIMARY_LABELS[primary] || primary
}

export function discoveryText(item: ReviewRerunItem): string {
  const before = item.discovery?.before || '未知'
  const after = item.discovery?.after || '未知'
  const primary = item.discovery?.primary ? ` · ${primaryText(item.discovery.primary)}` : ''
  return `${before} -> ${after}${primary}`
}
