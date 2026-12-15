/**
 * 晨报/午间报/晚报首页「今日专属」卡片组合式 Hook。
 *
 * 三个时段统一走 briefing.v1 信封（getBriefing），由薄投射层
 * toBriefingCardModel 生成卡片视图模型；当日无报告时按 7 个自然日回退，
 * 口径与早点听页一致。
 */
import { ref, computed, type Ref, type ComputedRef } from 'vue'
import { agentApi } from '@/shared/api/modules/agent'
import type { BriefingSlot } from '@/shared/types/briefing'
import {
  fetchBriefingWithFallback,
  toBriefingCardModel,
  type BriefingCardModel,
} from './briefingCard'
import { shanghaiDateString, shanghaiDateTimeParts } from './tradingTime'

/** 首页“今日专属”卡片展示的报告类型：晨报 / 午间报 / 晚报。 */
export type HomeBriefingType = 'morning' | 'midday' | 'evening'

export type BriefingStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error'

/** 首页展示类型 → briefing.v1 信封 slot。 */
export const SLOT_BY_HOME_TYPE: Record<HomeBriefingType, BriefingSlot> = {
  morning: 'pre',
  midday: 'mid',
  evening: 'post',
}

export interface BriefingCardState {
  type: Ref<HomeBriefingType>
  /** 用户请求日期，不因回退改写。 */
  date: Ref<string>
  typeLabel: ComputedRef<string>
  card: Ref<BriefingCardModel | null>
  loading: Ref<boolean>
  status: Ref<BriefingStatus>
  refresh: () => Promise<void>
}

/**
 * 根据上海当前时间判断报告类型：
 * - 15:30 及之后 → 晚报（收盘复盘）
 * - 12:00 – 15:30 → 午间报（午间报 12:05 生成）
 * - 其余时段（早间） → 晨报（9:10 生成）
 */
export function briefingTypeAtShanghaiTime(date: Date = new Date()): HomeBriefingType {
  const { hour, minute } = shanghaiDateTimeParts(date)
  if (hour > 15 || (hour === 15 && minute >= 30)) {
    return 'evening'
  }
  if (hour >= 12) {
    return 'midday'
  }
  return 'morning'
}

export function useBriefingCard(
  fixedType?: HomeBriefingType,
  fixedDate?: string,
): BriefingCardState {
  const type = ref<HomeBriefingType>(fixedType ?? briefingTypeAtShanghaiTime())
  const date = ref<string>(fixedDate ?? shanghaiDateString())
  const card = ref<BriefingCardModel | null>(null)
  const loading = ref(false)
  const status = ref<BriefingStatus>('idle')
  /** 刷新序号：丢弃类型/日期切换后迟到的旧响应。 */
  let loadSeq = 0

  const typeLabel = computed(() => {
    if (type.value === 'morning') return '晨报'
    if (type.value === 'midday') return '午间报'
    return '晚报'
  })

  async function fetchData() {
    const seq = ++loadSeq
    loading.value = true
    status.value = 'loading'

    try {
      const outcome = await fetchBriefingWithFallback(
        (slot, targetDate) => agentApi.getBriefing(slot, targetDate),
        SLOT_BY_HOME_TYPE[type.value],
        date.value,
        7,
      )
      if (seq !== loadSeq) return

      if (outcome.kind === 'ready') {
        card.value = toBriefingCardModel(outcome.envelope)
        status.value = 'ready'
      } else {
        card.value = null
        status.value = outcome.kind
      }
    } catch {
      if (seq === loadSeq) {
        card.value = null
        status.value = 'error'
      }
    } finally {
      if (seq === loadSeq) {
        loading.value = false
      }
    }
  }

  return {
    type,
    date,
    typeLabel,
    card,
    loading,
    status,
    refresh: fetchData,
  }
}
