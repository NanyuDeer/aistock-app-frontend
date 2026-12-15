<template>
  <view class="ai-event-report" v-if="detail">
    <view class="report-content">
      <!-- Hero 卡：白底 + 左侧蓝色色条 + 事件标题/来源/评级徽章（方案A 样式） -->
      <view class="hero-card">
        <view class="hero-bar"></view>
        <text class="hero-title">{{ detail.event.title }}</text>
        <!-- 事件影响存活度小标（标题下方单独一行；no_observation / 无数据不渲染） -->
        <VitalityBadge :vitality="detail.event.impactVitality" class="hero-vitality" />
        <view class="hero-meta">
          <text class="meta-label">来源：</text>
          <text
            v-if="detail.event.sourceInfo?.url"
            class="meta-link"
            @tap="openArticle"
          >{{ detail.event.sourceInfo.name }}</text>
          <text v-else-if="detail.event.source" class="meta-text">{{ detail.event.source }}</text>
          <text v-else class="meta-unverified">暂不可验证</text>
          <text class="meta-dot">·</text>
          <text class="meta-time">{{ formatDateTime(detail.event.publishTime) }}</text>
          <template v-if="detail.event.eventType">
            <text class="meta-dot">·</text>
            <text class="meta-type">{{ detail.event.eventType }}</text>
          </template>
        </view>
        <!-- 评级徽章：Step 1 完成后展示 -->
        <view
          v-if="detail.investmentSummary"
          class="hero-rating"
          :class="'rating-' + detail.investmentSummary.rating"
        >
          <text class="rating-text">{{ ratingLabel }}</text>
        </view>
      </view>

      <!-- Insight：洞见卡置顶（为什么 + 后续预判） -->
      <InsightCard
        v-if="insightCard.content"
        type="event"
        :title="insightCard.content"
        :trace="insightCard.trace"
        :forecast="insightCard.forecast"
        :time="insightCard.time"
        class="event-insight-card"
      />

      <!-- Step 1: AI投资机会 -->
      <AiAnalysisSection
        v-for="(step, index) in mainSteps"
        :key="step.id"
        :id="'step-' + step.id"
        :step-number="step.id"
        :title="step.title"
        :status="step.status"
        :explanation="(step.content.explanation as string) || ''"
        :streaming-text="(step.content.text as string) || ''"
        :is-first="index === 0"
        :is-last="index === mainSteps.length - 1"
      >
        <template v-if="step.status === 'completed'">
          <InvestmentSummaryCard :data="detail.investmentSummary" :judgment="detail.eventJudgment" />
        </template>
      </AiAnalysisSection>

      <!-- Step 2: 投资逻辑解析（过渡模块） -->
      <InvestmentLogicHeader v-if="logicStep?.status === 'completed'" />

      <!-- Step 3~5: 深度分析模块 -->
      <AiAnalysisSection
        v-for="(step, index) in analysisSteps"
        :key="step.id"
        :id="'step-' + step.id"
        :step-number="step.displayNumber"
        :title="step.title"
        :status="step.status"
        :explanation="(step.content.explanation as string) || ''"
        :streaming-text="(step.content.text as string) || ''"
        :is-first="index === 0"
        :is-last="index === analysisSteps.length - 1"
      >
        <template v-if="step.status === 'completed'">
          <AiEventUnderstanding v-if="step.id === 3" :data="detail.eventUnderstanding" />
          <AiTransmissionAnalysis v-else-if="step.id === 4" :data="detail.transmissionAnalysis" :event-title="detail.event.title" />
          <HistoryTimeline v-else-if="step.id === 5" :events="detail.historyEvents" />
        </template>
      </AiAnalysisSection>
    </view>

    <view class="report-footer" v-if="isAllCompleted">
      <text class="footer-text">以上分析由 AI 生成，不构成投资建议</text>
    </view>
  </view>

  <EmptyState v-else text="暂无分析数据" />
</template>

<script setup lang="ts">
import { onMounted, watch, nextTick, computed } from 'vue'
import type { EventDetailResponse, HistoryEvent } from '../types'
import { useAiReasoning } from '../composables/useAiReasoning'
import { formatDateTime } from '@/shared/utils/datetime'
import { EmptyState, InsightCard } from '@/shared/components'
import AiAnalysisSection from './AiAnalysisSection.vue'
import AiEventUnderstanding from './AiEventUnderstanding.vue'
import AiTransmissionAnalysis from './transmission/AiTransmissionAnalysis.vue'
import InvestmentSummaryCard from './InvestmentSummaryCard.vue'
import InvestmentLogicHeader from './InvestmentLogicHeader.vue'
import HistoryTimeline from './HistoryTimeline.vue'
import VitalityBadge from './VitalityBadge.vue'

interface Props { detail?: EventDetailResponse | null }
const props = defineProps<Props>()
const emit = defineEmits<{ 
  back: []
  'update:subtitle': [text: string]
}>()

const {
  visibleSteps, isAllCompleted, currentStep, currentStepTitle,
  startAnalysis,
} = useAiReasoning([
  { title: '投资机会洞见' },
  { title: '投资逻辑解析' },
  { title: '事件理解' },
  { title: '事件影响传导推理' },
  { title: '历史验证' },
])

/** 思考状态副标题，传递给 SubPageCard2 展示 */
const thinkingSubtitle = computed(() => {
  if (isAllCompleted.value) return '✓ 分析完成'
  return currentStepTitle.value || ''
})

/** Hero 卡评级徽章文案（与 InvestmentSummaryCard 保持一致） */
const ratingLabel = computed(() => {
  switch (props.detail?.investmentSummary?.rating) {
    case 'positive': return '★ 整体偏积极'
    case 'negative': return '★ 整体偏谨慎'
    default: return '★ 整体中性'
  }
})

/**
 * 事件洞见卡数据（为什么 + 后续预判）。
 * 数据源：AI 投资总结 investmentSummary —— 一句话结论作标题，
 * 核心要点作「溯源」、关注方向/风险作「预判」。
 * 后续由事件 agent 的 LLM 直接产出、溯源/预判全文。
 */
const insightCard = computed(() => {
  const summary = props.detail?.investmentSummary
  if (!summary) return { content: '', trace: '', forecast: '', time: '' }
  const trace = summary.keyPoints?.[0] || summary.conclusion || ''
  const forecast = summary.focusIndustries?.[0]?.reason
    || summary.opportunities?.[0]
    || summary.risks?.[0]
    || ''
  return {
    content: summary.conclusion || '',
    trace,
    forecast,
    time: props.detail?.event?.publishTime
      ? formatDateTime(props.detail.event.publishTime).slice(5, 16)
      : '',
  }
})

watch(thinkingSubtitle, (text) => {
  emit('update:subtitle', text)
}, { immediate: true })

onMounted(() => {
  if (!props.detail) return
  startAnalysis()
})

/** 打开来源原文 → 跨端跳转：H5 新标签打开，APP 内 web-view 打开；无链接友好提示 */
function openArticle(): void {
  const url = props.detail?.event?.sourceInfo?.url
  if (!url) {
    uni.showToast({ title: '暂无原文链接', icon: 'none' })
    return
  }
  // #ifdef H5
  window.open(url, '_blank')
  // #endif
  // #ifndef H5
  uni.navigateTo({ url: `/pages-sub-app/webview/index?url=${encodeURIComponent(url)}` })
  // #endif
}

/** Step 1: AI投资机会 */
const mainSteps = computed(() => visibleSteps.value.filter(s => s.id === 1))

/** Step 2: 投资逻辑解析（过渡） */
const logicStep = computed(() => visibleSteps.value.find(s => s.id === 2))

/**
 * 历史验证是否包含有效内容。
 * 有效：存在至少一条 title / year / industryChange 任一非空（仅空白字符视为空）的历史事件；
 * 无效：undefined / null / 空数组 / 数组内全部项为空（含占位/缺字段）→ 隐藏整个"历史验证"模块，
 *       避免页面出现只有标题的空区域。
 */
function hasValidHistory(events?: HistoryEvent[]): boolean {
  if (!Array.isArray(events) || events.length === 0) return false
  return events.some((ev) => {
    if (!ev || typeof ev !== 'object') return false
    return [ev.title, ev.year, ev.industryChange]
      .some((v) => typeof v === 'string' && v.trim() !== '')
  })
}

/** Step 3~5: 深度分析（显示序号连续化：02/03/04 —— 因 02 为无编号的过渡模块投资逻辑解析）
 *  历史验证(5) 无有效内容时整体隐藏（含模块标题/内容区/分割线），避免空白区域 */
const analysisSteps = computed(() => visibleSteps.value
  .filter(s => s.id >= 3)
  .map(s => ({ ...s, displayNumber: s.id - 1 }))
  .filter(s => s.id !== 5 || hasValidHistory(props.detail?.historyEvents)))

// ===== 自动滚动到当前步骤（仅滚动 scroll-view 容器，避免触发外层页面滚动导致 fixed 导航栏移位） =====
watch(currentStep, async (stepId) => {
  await nextTick()
  if (!stepId) return
  // #ifdef H5
  const el = document.getElementById('step-' + stepId)
  // 找到 SubPageCard2 的 scroll-view 容器，只滚动它
  const scrollContainer = document.querySelector('.sub-page-2-content .uni-scroll-view-content')
    || document.querySelector('.sub-page-2-content')
  if (el && scrollContainer) {
    const elRect = el.getBoundingClientRect()
    const containerRect = scrollContainer.getBoundingClientRect()
    // 计算元素相对于滚动容器的偏移量，留 8px 间距
    const offset = elRect.top - containerRect.top + scrollContainer.scrollTop - 8
    scrollContainer.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' })
  }
  // #endif
  // #ifdef APP-PLUS
  uni.createSelectorQuery().select('#step-' + stepId).boundingClientRect((rect: any) => {
    if (rect) uni.pageScrollTo({ scrollTop: rect.top - 120, duration: 300 })
  }).exec()
  // #endif
})

</script>

<style lang="scss" scoped>
.ai-event-report { padding: 0 0 48rpx; }

.event-insight-card {
  margin-bottom: 24rpx;
}

.report-content {
  padding: 16rpx 24rpx 0;
  --ev-text-secondary: #{$ink-soft};
  --ev-text-muted: #{$ink-mute};
  --ev-text-tertiary: #{$ink-soft};
}

/* ===== Hero 卡（方案A 样式：白底 + 左侧蓝色色条 + 标题/来源/评级徽章） ===== */
.hero-card {
  position: relative;
  background: $bg-card;
  border: 2rpx solid $line;
  border-radius: $r-md;
  padding: 24rpx 28rpx 22rpx 36rpx;
  margin-bottom: 24rpx;
  overflow: hidden;
}
.hero-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8rpx;
  background: $primary;
}
.hero-title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: $ink;
  line-height: 1.4;
  margin-bottom: 12rpx;
}
/* 事件影响存活度小标：标题下方单独一行，与来源元信息保持 12rpx 间距 */
.hero-vitality {
  margin-bottom: 12rpx;
}
.hero-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6rpx;
}
.meta-label {
  font-size: 22rpx;
  color: $ink-mute;
  flex-shrink: 0;
}
.meta-link {
  font-size: 22rpx;
  color: $primary;
  text-decoration: underline;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200rpx;
}
.meta-text {
  font-size: 22rpx;
  color: $ink-soft;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200rpx;
}
.meta-unverified {
  font-size: 22rpx;
  font-style: italic;
  color: $ink-mute;
  opacity: 0.7;
}
.meta-dot {
  font-size: 22rpx;
  color: $ink-mute;
}
.meta-time {
  font-size: 22rpx;
  color: $ink-mute;
}

/* 事件类型标签：与卡片 EVENT_TYPE_COLORS 语义一致，使用中性色 */
.meta-type {
  font-size: 22rpx;
  color: $primary;
}

/* 评级徽章：A股红涨绿跌——偏积极(positive)=红，偏谨慎(negative)=绿。
   注：--ev-negative 变量存 $up(红/涨)，--ev-positive 变量存 $down(绿/跌)，故交叉引用 */
.hero-rating {
  display: inline-flex;
  align-self: flex-start;
  padding: 6rpx 18rpx;
  border-radius: $r-full;
  margin-top: 16rpx;
}
.rating-positive {
  background: var(--ev-negative-soft);
  border: 2rpx solid var(--ev-negative-soft);
}
.rating-positive .rating-text { color: var(--ev-negative); }
.rating-neutral {
  background: rgba(148, 163, 184, 0.12);
  border: 2rpx solid rgba(148, 163, 184, 0.18);
}
.rating-neutral .rating-text { color: var(--ev-text-tertiary); }
.rating-negative {
  background: var(--ev-positive-soft);
  border: 2rpx solid var(--ev-positive-soft);
}
.rating-negative .rating-text { color: var(--ev-positive); }
.rating-text {
  font-size: 22rpx;
  font-weight: 600;
}

.report-footer { padding: 32rpx 48rpx 0; display: flex; justify-content: center; }
.footer-text { font-size: 20rpx; color: var(--ev-text-muted); }
</style>
