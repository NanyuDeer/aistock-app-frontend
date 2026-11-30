<template>
  <view class="section-list">
    <view v-if="sections.length" class="section-label">
      <text class="section-label-text">Agent 洞见</text>
      <view class="section-line" />
    </view>
    <view v-for="section in sections" :key="section.id" class="insight-row">
      <view class="insight-icon" :class="section.source ?? ''">
        <text class="insight-icon-text">{{ sourceIcon(section.source) }}</text>
      </view>
      <view class="insight-body">
        <view class="insight-top">
          <text class="insight-source">{{ sourceLabel(section.source) }}</text>
          <text class="sentiment-badge" :class="sentimentClass(sentimentOf(section))">
            {{ sentimentLabel(sentimentOf(section)) }}
          </text>
        </view>
        <text class="insight-conclusion">{{ section.conclusion }}</text>
        <view v-if="section.tags.length" class="insight-tags">
          <text
            v-for="tag in section.tags"
            :key="tag.text"
            class="mini-tag"
            :class="tag.type === 'sector' ? 'sector' : ''"
          >{{ tag.text }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { BriefingSection } from '@/shared/types/briefing'
import {
  SOURCE_ICONS,
  SOURCE_LABELS,
  SENTIMENT_LABELS,
  type BriefingSource,
  type Sentiment,
} from '@/shared/api/modules/briefing'

defineProps<{ sections: BriefingSection[] }>()

const SOURCE_LABEL_OVERRIDES: Record<string, string> = { midday: '盘中' }

function sourceLabel(source: string | null): string {
  if (!source) return '简报'
  return SOURCE_LABEL_OVERRIDES[source] ?? SOURCE_LABELS[source as BriefingSource] ?? source
}

function sourceIcon(source: string | null): string {
  if (!source) return '•'
  return SOURCE_ICONS[source as BriefingSource] ?? '•'
}

/** 根据洞见文字粗略判断利空利好（沿用原适配器的关键词口径，默认 mixed） */
function detectSentiment(text: string): Sentiment {
  if (/利好|上涨|增长|超预期|强势/.test(text)) return 'bull'
  if (/利空|下跌|下滑|低于预期|风险|承压/.test(text)) return 'bear'
  return 'mixed'
}

function sentimentOf(section: BriefingSection): Sentiment {
  return detectSentiment(`${section.title} ${section.conclusion}`)
}

function sentimentClass(sentiment: Sentiment): string {
  return `sentiment-${sentiment}`
}

function sentimentLabel(sentiment: Sentiment): string {
  return SENTIMENT_LABELS[sentiment] ?? sentiment
}
</script>

<style lang="scss" scoped>
/* 与正式页 briefing/index.vue 的 Agent 洞见行同款 */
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

.insight-row {
  display: flex;
  gap: 24rpx;
  align-items: flex-start;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  border: 1rpx solid $line;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
}

.insight-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: $primary;

  &.event { background: #d97706; }
  &.trend { background: #7c3aed; }
  &.alert { background: #e04545; }
  &.review { background: #e04545; }
  &.hot_burst { background: #0891b2; }
  &.wind_leader { background: $primary; }
}

.insight-icon-text {
  font-size: 28rpx;
  font-weight: 700;
  color: #ffffff;
}

.insight-body {
  flex: 1;
  min-width: 0;
}

.insight-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.insight-source {
  font-size: 28rpx;
  font-weight: 600;
  color: $ink;
  line-height: 1.4;
}

.sentiment-badge {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;

  &.sentiment-bull {
    background: rgba(224, 69, 69, 0.08);
    color: #e04545;
  }

  &.sentiment-bear {
    background: rgba(43, 168, 74, 0.08);
    color: #2ba84a;
  }

  &.sentiment-mixed {
    background: rgba(148, 163, 184, 0.10);
    color: #64748b;
  }
}

.insight-conclusion {
  font-size: 24rpx;
  color: #4b5563;
  line-height: 1.5;
  display: block;
  margin-bottom: 12rpx;
}

.insight-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.mini-tag {
  font-size: 20rpx;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(77, 124, 254, 0.04);
  color: $primary;

  &.sector {
    background: rgba(148, 163, 184, 0.10);
    color: #64748b;
  }
}
</style>
