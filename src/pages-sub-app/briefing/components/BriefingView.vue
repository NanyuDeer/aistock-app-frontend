<template>
  <view class="briefing-view">
    <BriefingAudioBar
      v-if="envelope.audio_path"
      :playing="playing"
      :status-text="statusText"
      :meta-text="metaText"
      @toggle="$emit('toggle-play')"
      @detail="$emit('detail')"
    />

    <!-- 早报：今日头条（共享高亮壳）+ 本周关注（任务 2）+ 洞见列表 -->
    <template v-if="envelope.slot === 'pre'">
      <BriefingHighlightCard
        v-if="envelope.display_report.highlight"
        :label="envelope.display_report.highlight.label"
        :conclusion="envelope.display_report.highlight.conclusion"
        :tags="envelope.display_report.highlight.tags"
        variant="headline"
      />
      <BriefingUpcomingEventsCard
        v-if="upcomingEvents.length"
        :events="upcomingEvents"
      />
      <BriefingSectionList :sections="visibleSections" />
    </template>

    <!-- 午报：盘中研判（共享高亮壳，仅多一个完整报告入口）+ 机会/风险对位 + 分段洞见 -->
    <template v-else-if="envelope.slot === 'mid'">
      <BriefingHighlightCard
        label="盘中研判"
        :conclusion="envelope.display_report.summary || '今日盘中报已生成'"
        detail-text="查看完整报告"
        variant="headline"
        @detail="$emit('detail')"
      />

      <view
        v-if="afternoonSection && (afternoonSection.opportunities?.length || middayRisks.length)"
        class="midday-section-card"
      >
        <view class="midday-section-head">
          <view class="midday-badge" :class="badgeClass(afternoonSection.title)">
            {{ badgeText(afternoonSection.title) }}
          </view>
          <view class="midday-section-body">
            <text class="midday-section-title">{{ afternoonSection.title }}</text>
          </view>
        </view>
        <view class="midday-dual-col">
          <view v-if="afternoonSection.opportunities?.length" class="midday-col">
            <view class="midday-col-label">
              <view class="midday-dot midday-dot--up" />
              <text class="midday-col-label-text midday-col-label-text--up">机会提示</text>
            </view>
            <view class="midday-pills">
              <BriefingChip
                v-for="(kw, kwIndex) in afternoonSection.opportunities"
                :key="`op-${kwIndex}`"
                :label="kw"
                tone="primary"
              />
            </view>
          </view>
          <view v-if="middayRisks.length" class="midday-col">
            <view class="midday-col-label">
              <view class="midday-dot midday-dot--down" />
              <text class="midday-col-label-text midday-col-label-text--down">风险提示</text>
            </view>
            <view class="midday-pills">
              <BriefingChip
                v-for="(risk, riskIndex) in middayRisks"
                :key="`risk-${riskIndex}`"
                :label="risk"
                tone="danger"
              />
            </view>
          </view>
        </view>
      </view>

      <template v-if="visibleSections.length">
        <view class="section-label">
          <text class="section-label-text">Agent 洞见</text>
          <view class="section-line" />
        </view>
        <view
          v-for="section in visibleSections"
          :key="section.id"
          class="midday-section-card"
        >
          <view v-if="section.title" class="midday-section-head">
            <view class="midday-badge" :class="badgeClass(section.title)">
              {{ badgeText(section.title) }}
            </view>
            <view class="midday-section-body">
              <text class="midday-section-title">{{ section.title }}</text>
              <text class="midday-section-conclusion">{{ section.conclusion }}</text>
            </view>
          </view>
          <text v-else class="midday-section-conclusion">{{ section.conclusion }}</text>
        </view>
      </template>

      <view v-if="middayRisks.length && !afternoonSection" class="midday-risk-card">
        <view class="midday-label">
          <view class="midday-badge midday-badge--risk">警</view>
          <text class="midday-label-text midday-risk-label-text">风险提示</text>
        </view>
        <view v-for="(risk, index) in middayRisks" :key="risk" class="midday-risk-item">
          <text class="midday-risk-index">{{ index + 1 }}</text>
          <text class="midday-risk">{{ risk }}</text>
        </view>
      </view>
    </template>

    <!-- 晚报：大盘洞见（共享高亮壳）+ 复盘洞见 + 大盘/板块专属卡 -->
    <template v-else>
      <BriefingHighlightCard
        v-if="eveningExtras?.has_anomaly && eveningExtras.anomaly_conclusion"
        label="大盘洞见"
        title="今日主因"
        :conclusion="eveningExtras.anomaly_conclusion"
        variant="explain"
      />
      <BriefingSectionList :sections="visibleSections" />
      <EveningMarketIndexCard
        v-if="eveningExtras && (eveningIndexes.length || eveningBreadth)"
        :indexes="eveningIndexes"
        :breadth="eveningBreadth"
      />
      <EveningSectorsCard
        v-if="eveningExtras && (eveningSectorRanking.topGainers.length || eveningSectorRanking.topLosers.length)"
        :presentation="{ sectorRanking: eveningSectorRanking }"
      />
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { BriefingEnvelopeV1 } from '@/shared/types/briefing'
import BriefingAudioBar from './BriefingAudioBar.vue'
import BriefingChip from './BriefingChip.vue'
import BriefingHighlightCard from './BriefingHighlightCard.vue'
import BriefingSectionList from './BriefingSectionList.vue'
import BriefingUpcomingEventsCard from './BriefingUpcomingEventsCard.vue'
import EveningMarketIndexCard from './EveningMarketIndexCard.vue'
import EveningSectorsCard from './EveningSectorsCard.vue'

const props = withDefaults(defineProps<{
  envelope: BriefingEnvelopeV1
  playing?: boolean
  /** 可选覆盖音频条文案；缺省用信封版本信息。 */
  audioStatusText?: string
  audioMetaText?: string
}>(), {
  playing: false,
  audioStatusText: '',
  audioMetaText: '',
})

defineEmits<{
  (event: 'toggle-play'): void
  (event: 'detail'): void
}>()

const statusText = computed(() => props.audioStatusText
  || (props.playing ? '正在播放播报' : '播报已生成'))
const metaText = computed(() => props.audioMetaText
  || `版本 ${props.envelope.schema_version} · ${props.envelope.date}`)

const eveningExtras = computed(() => props.envelope.evening_extras)

/** 早报「本周关注」：app-api 只在 pre 且有数据时下发该字段（任务 2）。 */
const upcomingEvents = computed(() => (
  props.envelope.slot === 'pre'
    ? props.envelope.display_report.upcoming_events ?? []
    : []
))

const eveningIndexes = computed(() => (eveningExtras.value?.indexes ?? []).map((item) => ({
  name: item.name,
  close: item.close,
  pctChange: item.pct_change,
})))

const eveningBreadth = computed(() => {
  const breadth = eveningExtras.value?.breadth
  if (!breadth) return null
  return {
    advanceCount: breadth.advance_count,
    declineCount: breadth.decline_count,
    flatCount: breadth.flat_count,
  }
})

const eveningSectorRanking = computed(() => ({
  topGainers: (eveningExtras.value?.sector_ranking.top_gainers ?? []).map((item) => ({
    name: item.name,
    pctChange: item.pct_change,
  })),
  topLosers: (eveningExtras.value?.sector_ranking.top_losers ?? []).map((item) => ({
    name: item.name,
    pctChange: item.pct_change,
  })),
}))

const afternoonSection = computed(() => props.envelope.display_report.sections.find(
  (section) => section.opportunities?.length || section.risks?.length,
) ?? null)

const middayRisks = computed(() => {
  const risks = props.envelope.display_report.risks
  if (risks.length) return risks
  return afternoonSection.value?.risks ?? []
})

const visibleSections = computed(() => {
  const sections = props.envelope.display_report.sections
  if (props.envelope.slot === 'pre') {
    return sections.filter((section) => !section.is_headline)
  }
  if (props.envelope.slot === 'post') {
    const review = sections.filter((section) => section.title === '收盘复盘')
    return review.length ? review : sections
  }
  // mid：带机会/风险的分段已在上方双栏卡展示，列表里不再重复
  return sections.filter((section) => section !== afternoonSection.value)
})

function badgeText(title: string): string {
  if (/盘面|回顾/.test(title)) return '盘'
  if (/前瞻|午后|展望/.test(title)) return '瞻'
  if (/资金|情绪/.test(title)) return '金'
  return '点'
}

/** 盘中要点分段标识配色：盘面回顾→蓝、午后前瞻→紫、资金情绪→橙 */
function badgeClass(title: string): string {
  if (/盘面|回顾/.test(title)) return 'midday-badge--blue'
  if (/前瞻|午后|展望/.test(title)) return 'midday-badge--purple'
  if (/资金|情绪/.test(title)) return 'midday-badge--orange'
  return 'midday-badge--blue'
}
</script>

<style lang="scss" scoped>
.briefing-view {
  display: flex;
  flex-direction: column;
}

/* ===== 午报：分段卡与机会/风险对位（与正式页 briefing/index.vue 同款） ===== */
.midday-section-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  border: 1rpx solid $line;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
}

.midday-section-head {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.midday-section-body {
  flex: 1;
  min-width: 0;
}

.midday-section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  line-height: 1.4;
  margin-bottom: 6rpx;
}

.midday-section-conclusion {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 24rpx;
  color: #4b5563;
  line-height: 1.5;
}

.midday-badge {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: $primary;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
}

.midday-badge--blue { background: $primary; }
.midday-badge--purple { background: #7c3aed; }
.midday-badge--orange { background: #d97706; }
.midday-badge--risk { background: #e04545; }

.midday-dual-col {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-top: 20rpx;
}

.midday-col {
  flex: 1 1 240rpx;
  min-width: 0;
}

.midday-col-label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 12rpx;
}

.midday-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 4rpx;
}

.midday-dot--up { background: #0b5fff; }
.midday-dot--down { background: #e04545; }

.midday-col-label-text {
  font-size: 24rpx;
  font-weight: 700;
}

.midday-col-label-text--up { color: #0b5fff; }
.midday-col-label-text--down { color: #e04545; }

.midday-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.midday-risk-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx 32rpx;
  margin-bottom: 16rpx;
  border: 1rpx solid $line;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
}

.midday-label {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.midday-label-text {
  font-size: 22rpx;
  font-weight: 700;
  color: $primary;
  letter-spacing: 2rpx;
}

.midday-risk-label-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #e04545;
}

.midday-risk-item {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  margin-top: 18rpx;
  padding-left: 20rpx;
}

.midday-risk-index {
  width: 36rpx;
  height: 36rpx;
  border-radius: 10rpx;
  background: rgba(224, 69, 69, 0.10);
  color: #e04545;
  font-size: 22rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2rpx;
}

.midday-risk {
  font-size: 24rpx;
  color: #4b5563;
  line-height: 1.5;
  flex: 1;
}

/* 分区标签 */
.section-label {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
  margin-top: 8rpx;
}

.section-label-text {
  font-size: 26rpx;
  font-weight: 600;
  color: #9ca3af;
  flex-shrink: 0;
}

.section-line {
  flex: 1;
  height: 1rpx;
  background: $line;
}
</style>
