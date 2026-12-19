<template>
  <view class="jrb">
    <view class="jrb__head">
      <text class="jrb__title">反对意见</text>
      <view
        v-if="refutation"
        class="jrb-tag"
        :class="`jrb-tag--${refutationVerdictTone(refutation.overall_verdict)}`"
      >
        <text class="jrb-tag__text">{{ refutationVerdictLabel(refutation.overall_verdict) }}</text>
      </view>
    </view>

    <!-- refutation 为空：只显示说明（本日未运行独立反证等），不显示绿勾 -->
    <view v-if="!refutation" class="jrb__none">
      <text class="jrb__none-text">{{ noteText }}</text>
    </view>

    <template v-else>
      <text class="jrb__reason">{{ humanizeMachineText(refutation.overall_reason) || '暂无整体说明' }}</text>

      <!-- 覆盖范围必须显示（仅自有证据、排除项、未含搜索结果） -->
      <view class="jrb__coverage">
        <text class="jrb__coverage-text">{{ coverageSummary }}</text>
        <text v-if="coverageWindow" class="jrb__coverage-window">{{ coverageWindow }}</text>
      </view>

      <view v-if="!claimItems.length" class="jrb__clean">
        <text class="jrb__clean-text">未发现明显反证</text>
      </view>

      <view v-else class="jrb__list">
        <view v-for="(item, idx) in claimItems" :key="item.claim_id || idx" class="jrb-item">
          <view class="jrb-item__head">
            <text class="jrb-item__id">{{ item.claim_id }}</text>
            <view
              class="jrb-tag jrb-tag--sm"
              :class="`jrb-tag--${claimRefutationTone(item.verdict)}`"
            >
              <text class="jrb-tag__text">{{ claimRefutationLabel(item.verdict) }}</text>
            </view>
          </view>

          <text class="jrb-item__reason">{{ humanizeMachineText(item.reason) || '未说明原因' }}</text>

          <!-- 替代解释单独一块（不合并到反证理由里；候选 id/结论词中文化） -->
          <view v-if="humanizeMachineText(item.alternative)" class="jrb-item__alt">
            <text class="jrb-item__alt-label">替代解释</text>
            <text class="jrb-item__alt-text">也可能是：{{ humanizeMachineText(item.alternative) }}</text>
          </view>

          <view v-if="item.invalid_if" class="jrb-item__invalid">
            <text class="jrb-item__invalid-text">失效条件：{{ invalidIfText(item.invalid_if) }}</text>
          </view>

          <view v-if="item.evidence_ids && item.evidence_ids.length" class="jrb-item__evidence">
            <view v-for="eid in item.evidence_ids" :key="eid" class="jrb-ev">
              <view
                class="jrb-ev__row"
                @tap="toggleEvidence(evidenceKey(item.claim_id || '', eid))"
              >
                <text class="jrb-ev__title">{{ evidenceTitle(eid) }}</text>
                <text class="jrb-ev__more">
                  {{ opened === evidenceKey(item.claim_id || '', eid) ? '收起' : '查看依据' }}
                </text>
              </view>
              <view
                v-if="opened === evidenceKey(item.claim_id || '', eid)"
                class="jrb-ev__detail"
              >
                <text v-for="(line, lidx) in evidenceLines(eid)" :key="lidx" class="jrb-ev__line">
                  {{ line }}
                </text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FiveQuestionsPayload } from '@/shared/api/modules/review'
import {
  claimRefutationLabel,
  claimRefutationTone,
  coverageText,
  coverageWindowText,
  humanizeMachineText,
  invalidIfText,
  normalizeFiveQuestions,
  refutationVerdictLabel,
  refutationVerdictTone,
  sourceDetailLines,
  sourceTitle,
} from '../judgmentDisplay'

const props = withDefaults(
  defineProps<{
    payload?: FiveQuestionsPayload | null
  }>(),
  { payload: null },
)

/** 容错归一化，避免旧数据/缺字段时组件抛错 */
const normalized = computed(() => normalizeFiveQuestions(props.payload))
const refutation = computed(() => normalized.value?.refutation ?? null)
const noteText = computed(() => {
  const note = (normalized.value?.refutation_note ?? '').trim()
  return note || '本日未生成独立反证'
})
const claimItems = computed(() => refutation.value?.claim_refutations ?? [])
const coverageSummary = computed(() => coverageText(refutation.value?.coverage))
const coverageWindow = computed(() => coverageWindowText(refutation.value?.coverage))

const opened = ref('')

function evidenceKey(claimId: string, evidenceId: string): string {
  return `${claimId}::${evidenceId}`
}

function toggleEvidence(key: string): void {
  opened.value = opened.value === key ? '' : key
}

function findSource(evidenceId: string) {
  return (normalized.value?.sources ?? []).find((source) => source.evidence_id === evidenceId) ?? null
}

function evidenceTitle(evidenceId: string): string {
  const source = findSource(evidenceId)
  return source ? sourceTitle(source) : evidenceId
}

function evidenceLines(evidenceId: string): string[] {
  return sourceDetailLines(findSource(evidenceId), evidenceId)
}
</script>

<style lang="scss" scoped>
.jrb {
  background: $bg-card;
  border: 1rpx solid $line;
  border-radius: $radius-base;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
}

.jrb__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.jrb__title {
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
  line-height: $lh-base;
}

/* ===== 长方形标签（不用胶囊） ===== */
.jrb-tag {
  flex-shrink: 0;
  padding: 4rpx 16rpx;
  border-radius: $r-xs;
  border: 1rpx solid transparent;
}

.jrb-tag--sm {
  padding: 2rpx 12rpx;
}

.jrb-tag__text {
  font-size: $font-size-sm;
  font-weight: 600;
  line-height: $lh-tight;
}

.jrb-tag--overturned {
  background: $up-soft;
  border-color: $up;
}

.jrb-tag--overturned .jrb-tag__text {
  color: $up;
}

.jrb-tag--weakened {
  background: $warning-bg;
  border-color: $warning;
}

.jrb-tag--weakened .jrb-tag__text {
  color: $warning;
}

/* 成立用中性蓝，克制且不用绿色打勾 */
.jrb-tag--upheld {
  background: $primary-50;
  border-color: $primary-200;
}

.jrb-tag--upheld .jrb-tag__text {
  color: $primary;
}

.jrb-tag--inconclusive {
  background: $bg-soft;
  border-color: $line-strong;
}

.jrb-tag--inconclusive .jrb-tag__text {
  color: $ink-soft;
}

.jrb__none {
  padding: 12rpx 0 4rpx;
}

.jrb__none-text {
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
}

.jrb__reason {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
  margin-bottom: 16rpx;
}

.jrb__coverage {
  background: $bg-soft;
  border: 1rpx solid $line;
  border-radius: $r-xs;
  padding: 14rpx 16rpx;
  margin-bottom: 20rpx;
}

.jrb__coverage-text {
  display: block;
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
}

.jrb__coverage-window {
  display: block;
  margin-top: 6rpx;
  font-size: $font-size-sm;
  color: $ink-mute;
  line-height: $lh-base;
}

.jrb__clean {
  padding: 8rpx 0;
}

.jrb__clean-text {
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
}

.jrb__list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.jrb-item {
  border: 1rpx solid $line;
  border-radius: $r-xs;
  padding: 18rpx 20rpx;
  background: $bg-card;
}

.jrb-item__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 10rpx;
}

.jrb-item__id {
  flex: 1;
  min-width: 0;
  font-size: $font-size-sm;
  color: $ink-mute;
  line-height: $lh-base;
  word-break: break-all;
}

.jrb-item__reason {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.jrb-item__alt {
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  background: $bg-soft;
  border: 1rpx solid $line;
  border-left: 6rpx solid $primary-200;
  border-radius: $r-xs;
}

.jrb-item__alt-label {
  display: block;
  font-size: $font-size-sm;
  font-weight: 600;
  color: $primary;
  margin-bottom: 6rpx;
  line-height: $lh-tight;
}

.jrb-item__alt-text {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.jrb-item__invalid {
  margin-top: 10rpx;
}

.jrb-item__invalid-text {
  display: block;
  font-size: $font-size-sm;
  color: $ink-soft;
  line-height: $lh-base;
}

.jrb-item__evidence {
  margin-top: 14rpx;
  border-top: 1rpx solid $line-soft;
  padding-top: 10rpx;
}

.jrb-ev + .jrb-ev {
  margin-top: 8rpx;
}

.jrb-ev__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 8rpx 0;
}

.jrb-ev__title {
  flex: 1;
  min-width: 0;
  font-size: $font-size-base;
  color: $primary;
  line-height: $lh-base;
}

.jrb-ev__more {
  flex-shrink: 0;
  font-size: $font-size-sm;
  color: $primary;
  line-height: $lh-base;
}

.jrb-ev__detail {
  padding: 14rpx 16rpx;
  background: $bg-soft;
  border: 1rpx solid $line;
  border-radius: $r-xs;
}

.jrb-ev__line {
  display: block;
  font-size: $font-size-sm;
  color: $ink-soft;
  line-height: $lh-base;
}
</style>
