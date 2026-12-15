<template>
  <view class="ris">
    <!-- 顶部：节奏洞见标签 + 时间 -->
    <view class="ris__head">
      <view class="ris__tag">
        <text class="ris__tag-brand">洞见</text>
        <text class="ris__tag-dot">·</text>
        <text class="ris__tag-word">节奏</text>
      </view>
      <view v-if="insight.time || insight.timeNote" class="ris__time-group">
        <text v-if="insight.time" class="ris__time">{{ insight.time }}</text>
        <text v-if="insight.timeNote" class="ris__time-note">{{ insight.timeNote }}</text>
      </view>
    </view>

    <!-- 第一层：市场状态（FA-1/FA-2：状态在最上面） -->
    <view class="ris__state-row">
      <RhythmStateBadge :state="insight.marketState" :status="insight.marketStateStatus" />
    </view>

    <!-- 当前焦点（有依据才显示：下一事件 / 事件窗 / 首要破局观察对象） -->
    <view v-if="insight.focus" class="ris__focus">
      <text class="ris__focus-key">当前焦点</text>
      <text class="ris__focus-text">{{ insight.focus }}</text>
    </view>

    <!-- 第二层：仓位（最终档位）+ 压档说明 -->
    <view class="ris__position">
      <text class="ris__pos-label">当前仓位</text>
      <view class="ris__pos-line">
        <view class="ris__pos-tier" :style="{ background: positionColor(insight.positionIndex) }">
          <text class="ris__pos-tier-text">{{ positionShort(insight.positionIndex) || '—' }}</text>
        </view>
        <text class="ris__pos-text">{{ insight.positionText || '仓位建议暂缺' }}</text>
      </view>
      <!-- FA-3：被状态上限压制时必须说明原因 -->
      <view v-if="insight.cappedByState && insight.capNote" class="ris__cap-note">
        <text class="ris__cap-note-key">为何压档</text>
        <text class="ris__cap-note-text">{{ insight.capNote }}</text>
      </view>
    </view>

    <!-- FA-4/5/6/7：破局条件块（仅横盘/转换态显示） -->
    <RhythmBreakSignals
      :state="insight.marketState"
      :signals="insight.breakSignals"
      :gap="insight.breakSignalsGap"
    />

    <!-- 原有事件预判（恢复）：结构化条件情景块，沿用 ConditionalForecastBlock -->
    <view v-if="insight.structured" class="ris__forecast">
      <ConditionalForecastBlock :structured="insight.structured" />
    </view>

    <!-- 溯源：保留原能力，顺序放在状态/焦点/仓位/破局之后 -->
    <view v-if="insight.traceText" class="ris__trace">
      <text class="ris__trace-key">溯源</text>
      <text class="ris__trace-text">{{ insight.traceText }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import RhythmStateBadge from './RhythmStateBadge.vue'
import ConditionalForecastBlock from '@/shared/components/ConditionalForecastBlock.vue'
import RhythmBreakSignals from './RhythmBreakSignals.vue'
import { positionColor, positionShort } from '@/shared/utils/rhythmColors'
import type { RhythmInsightCard } from '../utils/rhythmInsight'

defineProps<{ insight: RhythmInsightCard }>()
</script>

<style lang="scss" scoped>
@import '@/shared/styles/variables.scss';

.ris {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 24rpx;
  border-radius: 24rpx;
  background: #fff;
  border: 1rpx solid $line;
}
.ris__head { display: flex; align-items: center; justify-content: space-between; }
.ris__tag { display: flex; align-items: baseline; gap: 8rpx; }
.ris__tag-brand { font-size: 28rpx; font-weight: 700; color: $primary; }
.ris__tag-dot { font-size: 24rpx; color: $ink-mute; }
.ris__tag-word { font-size: 26rpx; font-weight: 600; color: $primary; }
.ris__time-group { display: flex; align-items: baseline; gap: 8rpx; }
.ris__time { font-size: 22rpx; color: $ink-mute; }
.ris__time-note { font-size: 22rpx; color: $ink-faint; }

.ris__state-row { display: flex; }
.ris__focus {
  display: flex;
  gap: 10rpx;
  align-items: baseline;
  padding: 12rpx 16rpx;
  border-radius: 12rpx;
  background: #f8fafc;
}
.ris__focus-key { font-size: 22rpx; color: $ink-mute; flex: 0 0 auto; }
.ris__focus-text { font-size: 24rpx; color: $ink; line-height: 1.5; }

.ris__position { padding-top: 4rpx; }
.ris__pos-label { display: block; font-size: 22rpx; color: $ink-mute; margin-bottom: 8rpx; }
.ris__pos-line { display: flex; align-items: center; gap: 12rpx; flex-wrap: wrap; }
.ris__pos-tier {
  min-width: 44rpx;
  height: 44rpx;
  padding: 0 10rpx;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ris__pos-tier-text { color: #fff; font-size: 24rpx; font-weight: 700; }
.ris__pos-text { font-size: 34rpx; font-weight: 700; color: $primary; }
.ris__cap-note {
  margin-top: 12rpx;
  padding: 14rpx 16rpx;
  border-radius: 12rpx;
  background: #fffaeb;
  border: 1rpx solid #f79009;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}
.ris__cap-note-key { font-size: 20rpx; color: #b54708; font-weight: 700; }
.ris__cap-note-text { font-size: 24rpx; color: #7a2e0e; line-height: 1.5; }

.ris__forecast { margin-top: 4rpx; }

.ris__trace {
  display: flex;
  gap: 10rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed $line;
}
.ris__trace-key { font-size: 22rpx; color: $primary; flex: 0 0 auto; }
.ris__trace-text { font-size: 22rpx; color: $ink-soft; line-height: 1.5; }
</style>
