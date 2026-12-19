<template>
  <view class="fqp">
    <view v-if="!normalizedPayload" class="fqp-empty-state">
      <text class="fqp-empty-state__text">该日研判暂无五问数据</text>
    </view>

    <template v-else>
      <view
        v-for="q in questions"
        :key="q.key"
        class="fqp-card"
        :class="[`fqp-card--${q.key}`, isSilentExpectation(q) ? 'fqp-card--silent' : '']"
      >
        <view class="fqp-card__head">
          <text class="fqp-card__title">{{ q.title }}</text>
          <view class="fqp-tag" :class="`fqp-tag--${statusTone(q.status)}`">
            <text class="fqp-tag__text">{{ statusLabel(q.status) }}</text>
          </view>
        </view>

        <!-- FB-2：Q3 暂不可答 = 主动诚实（灰底 + 说明缺什么，不裸露机器码） -->
        <view v-if="isSilentExpectation(q)" class="fqp-honest">
          <text class="fqp-honest__lead">系统选择不强行作答 · 主动诚实</text>
          <text class="fqp-honest__text">{{ expectationHonestyText(q) }}</text>
        </view>

        <!-- FB-3 / FB-4：Q2 传导深度标签 + 链条节点 -->
        <template v-if="q.key === 'transmission'">
          <view v-if="q.transmission_depth" class="fqp-depth">
            <view class="fqp-depth__row">
              <view class="fqp-depth__tag" :class="`fqp-depth__tag--${depthTone(q.transmission_depth.depth)}`">
                <text class="fqp-depth__tag-text">{{ depthLabel(q.transmission_depth.depth) }}</text>
              </view>
              <text
                class="fqp-depth__hint"
                :class="{ 'is-warn': depthTone(q.transmission_depth.depth) === 'fact' }"
              >
                {{ depthHint(q.transmission_depth.depth) }}
              </text>
            </view>
            <text v-if="depthDowngradeNote(q)" class="fqp-depth__note">{{ depthDowngradeNote(q) }}</text>
          </view>

          <view v-if="chainOf(q).length" class="fqp-chain">
            <template v-for="(node, idx) in chainOf(q)" :key="`${idx}-${node}`">
              <view class="fqp-chain__node">
                <text class="fqp-chain__node-text">{{ node }}</text>
              </view>
              <text v-if="idx < chainOf(q).length - 1" class="fqp-chain__arrow">→</text>
            </template>
          </view>
          <!-- 无 chain 时不编造箭头链（claims 仅按普通结论列出）；仅真实 chain 长度 1-2 才提示不足 3 环 -->
          <text v-else class="fqp-chain__empty">未提供传导链</text>
          <text v-if="chainOf(q).length > 0 && chainOf(q).length < 3" class="fqp-chain__short">
            传导链不足 3 环
          </text>
        </template>

        <!-- FB-5 / FB-6：Q4 固定三小块（缺字段显示待补充；精确百分比先拦截再渲染） -->
        <view v-if="q.key === 'pricing'" class="fqp-pricing">
          <view v-for="cell in pricingCells(q)" :key="cell.key" class="fqp-pricing__cell">
            <text class="fqp-pricing__label">{{ cell.label }}</text>
            <text class="fqp-pricing__value" :class="{ 'is-blocked': cell.blocked }">{{ cell.text }}</text>
          </view>
        </view>

        <!-- 结论列表（展示层去重：与 Q4 三小块 / Q2 链条重复的 claim 不重复渲染） -->
        <view v-if="visibleClaims(q).length" class="fqp-claims">
          <view
            v-for="(claim, cidx) in visibleClaims(q)"
            :key="claim.claim_id || `${q.key}-claim-${cidx}`"
            class="fqp-claim"
          >
            <text class="fqp-claim__text" :class="{ 'is-blocked': claimBlocked(q, claim) }">
              {{ claimText(q, claim) }}
            </text>
            <view
              v-if="claim.status"
              class="fqp-tag fqp-tag--sm"
              :class="`fqp-tag--${statusTone(claim.status)}`"
            >
              <text class="fqp-tag__text">{{ statusLabel(claim.status) }}</text>
            </view>
          </view>
        </view>

        <!-- 缺口说明（Q3 insufficient 已由主动诚实块承接） -->
        <view v-if="missingLines(q).length" class="fqp-missing">
          <text v-for="(line, midx) in missingLines(q)" :key="midx" class="fqp-missing__line">
            暂缺依据：{{ line }}
          </text>
        </view>

        <!-- 空结论兜底 -->
        <text v-if="showEmptyNote(q)" class="fqp-empty">暂无结论</text>

        <!-- FB-7：来源标记（默认折叠，点击展开后渲染 chip；否则标注本日冻结快照） -->
        <view class="fqp-card__foot">
          <template v-if="cardSources(q).length">
            <view class="fqp-source-toggle" @tap="toggleSources(q.key)">
              <text class="fqp-source-toggle__text">来源 {{ cardSources(q).length }} 条 · {{ isSourcesExpanded(q.key) ? '收起 ▴' : '展开 ▾' }}</text>
            </view>
            <view v-if="isSourcesExpanded(q.key)" class="fqp-chips">
              <view
                v-for="source in cardSources(q)"
                :key="source.evidence_id || source.title"
                class="fqp-chip"
              >
                <text class="fqp-chip__text">{{ sourceTitle(source) }}</text>
              </view>
            </view>
          </template>
          <text v-else class="fqp-source-fallback">来源：本日冻结快照</text>
        </view>
      </view>

      <!-- FB-8：五问分歧（conflicts 非空才渲染；候选 id/结论词中文化） -->
      <view v-if="conflicts.length" class="fqp-conflicts">
        <text class="fqp-conflicts__title">五问分歧</text>
        <view v-for="(conflict, idx) in conflicts" :key="idx" class="fqp-conflict">
          <text v-if="conflictPartiesText(conflict.parties)" class="fqp-conflict__parties">
            {{ conflictPartiesText(conflict.parties) }}
          </text>
          <text v-if="humanizeMachineText(conflict.reason)" class="fqp-conflict__reason">
            {{ humanizeMachineText(conflict.reason) }}
          </text>
          <text v-if="humanizeMachineText(conflict.resolution)" class="fqp-conflict__resolution">
            处理：{{ humanizeMachineText(conflict.resolution) }}
          </text>
        </view>
      </view>

      <!-- FB-7：上游研判血缘 -->
      <view v-if="lineage" class="fqp-lineage">
        <text class="fqp-lineage__text">{{ lineage }}</text>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type {
  FiveQuestionClaimView,
  FiveQuestionConflict,
  FiveQuestionSource,
  FiveQuestionView,
  FiveQuestionsPayload,
} from '@/shared/api/modules/review'
import {
  conflictPartiesText,
  depthDowngradeNote,
  depthHint,
  depthLabel,
  depthTone,
  displayClaims,
  expectationHonestyText,
  humanizeMachineText,
  missingLines,
  normalizeFiveQuestions,
  parentJudgmentText,
  sanitizePricingText,
  sourceTitle,
  sourcesForItem,
  statusLabel,
  statusTone,
  transmissionChain,
} from '../judgmentDisplay'

const props = withDefaults(
  defineProps<{
    payload?: FiveQuestionsPayload | null
  }>(),
  { payload: null },
)

/** 容错归一化：即使服务端缺失部分问题，也按固定顺序补足 5 块（FB-1） */
const normalizedPayload = computed(() => normalizeFiveQuestions(props.payload))
const questions = computed<FiveQuestionView[]>(() => normalizedPayload.value?.questions_view ?? [])
const conflicts = computed<FiveQuestionConflict[]>(() => normalizedPayload.value?.conflicts ?? [])
const lineage = computed(() => parentJudgmentText(normalizedPayload.value))

/** 每张卡片的来源 chips 默认折叠（按问题 key 记录展开态） */
const expandedSources = ref<Record<string, boolean>>({})

function isSourcesExpanded(key: string): boolean {
  return expandedSources.value[key] === true
}

function toggleSources(key: string): void {
  expandedSources.value = { ...expandedSources.value, [key]: !isSourcesExpanded(key) }
}

function cardSources(q: FiveQuestionView): FiveQuestionSource[] {
  return sourcesForItem(q, normalizedPayload.value)
}

/** 展示层过滤与上方区块重复的 claim（不改原始数据） */
function visibleClaims(q: FiveQuestionView): FiveQuestionClaimView[] {
  return displayClaims(q)
}

function isSilentExpectation(q: FiveQuestionView): boolean {
  return q.key === 'expectation' && q.status === 'insufficient'
}

function chainOf(q: FiveQuestionView): string[] {
  return transmissionChain(q)
}

interface PricingCell {
  key: 'priced_in' | 'not_priced_in' | 'repricing_trigger'
  label: string
  text: string
  blocked: boolean
}

const PRICING_CELL_DEFS: ReadonlyArray<{
  key: PricingCell['key']
  label: string
}> = [
  { key: 'priced_in', label: '已含' },
  { key: 'not_priced_in', label: '未含' },
  { key: 'repricing_trigger', label: '何时重定价' },
]

/** Q4 固定三小块：缺字段显示「待补充」，命中精确百分比先拦截（FB-5 / FB-6） */
/** Q4 的 claims 同样要过 FB-6 拦截（否则「已反映 70%」会从结论列表漏出） */
function claimText(q: FiveQuestionView, claim: FiveQuestionClaimView): string {
  const raw = (claim.statement ?? '').trim()
  if (!raw) return '待补充'
  if (q.key === 'pricing') return sanitizePricingText(raw).text
  return raw
}

function claimBlocked(q: FiveQuestionView, claim: FiveQuestionClaimView): boolean {
  if (q.key !== 'pricing') return false
  return sanitizePricingText(claim.statement).blocked
}

function pricingCells(q: FiveQuestionView): PricingCell[] {
  const pricing = q.pricing
  return PRICING_CELL_DEFS.map(({ key, label }) => {
    const sanitized = sanitizePricingText(pricing?.[key])
    return {
      key,
      label,
      text: sanitized.text || '待补充',
      blocked: sanitized.blocked,
    }
  })
}

function showEmptyNote(q: FiveQuestionView): boolean {
  if (visibleClaims(q).length) return false
  if (missingLines(q).length) return false
  if (isSilentExpectation(q)) return false
  // Q4 三小块固定出现，不算「暂无结论」
  if (q.key === 'pricing') return false
  // Q2 已有传导链节点时也不算空
  if (q.key === 'transmission' && chainOf(q).length) return false
  return true
}
</script>

<style lang="scss" scoped>
.fqp {
  padding-bottom: 8rpx;
}

.fqp-empty-state {
  padding: 80rpx 24rpx;
  text-align: center;
}

.fqp-empty-state__text {
  font-size: $font-size-md;
  color: $ink-soft;
  line-height: $lh-base;
}

/* ===== 单个问题卡（长方形标签 + 卡片边界清晰） ===== */
.fqp-card {
  background: $bg-card;
  border: 1rpx solid $line;
  border-radius: $radius-base;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
}

.fqp-card--silent {
  background: $bg-soft;
  border-color: $line-strong;
}

.fqp-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.fqp-card__title {
  flex: 1;
  min-width: 0;
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
  line-height: $lh-base;
}

.fqp-tag {
  flex-shrink: 0;
  padding: 4rpx 16rpx;
  border-radius: $r-xs;
  border: 1rpx solid transparent;
}

.fqp-tag--sm {
  padding: 2rpx 12rpx;
}

.fqp-tag__text {
  font-size: $font-size-sm;
  font-weight: 600;
  line-height: $lh-tight;
}

.fqp-tag--confirmed {
  background: $primary-50;
  border-color: $primary-200;
}

.fqp-tag--confirmed .fqp-tag__text {
  color: $primary;
}

.fqp-tag--hypothesis {
  background: $warning-bg;
  border-color: $warning-soft;
}

.fqp-tag--hypothesis .fqp-tag__text {
  color: $warning;
}

.fqp-tag--insufficient,
.fqp-tag--neutral {
  background: $bg-soft;
  border-color: $line-strong;
}

.fqp-tag--insufficient .fqp-tag__text,
.fqp-tag--neutral .fqp-tag__text {
  color: $ink-soft;
}

/* ===== FB-2：主动不答说明块 ===== */
.fqp-honest {
  background: $bg-card;
  border: 1rpx solid $line-strong;
  border-left: 6rpx solid $ink-mute;
  border-radius: $r-xs;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
}

.fqp-honest__lead {
  display: block;
  font-size: $font-size-sm;
  font-weight: 600;
  color: $ink-soft;
  margin-bottom: 8rpx;
  line-height: $lh-base;
}

.fqp-honest__text {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

/* ===== FB-4：传导深度三档 ===== */
.fqp-depth {
  margin-bottom: 16rpx;
}

.fqp-depth__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
}

.fqp-depth__tag {
  flex-shrink: 0;
  padding: 4rpx 16rpx;
  border-radius: $r-xs;
  border: 1rpx solid transparent;
}

.fqp-depth__tag-text {
  font-size: $font-size-sm;
  font-weight: 600;
  line-height: $lh-tight;
}

.fqp-depth__tag--flow {
  background: $primary;
  border-color: $primary;
}

.fqp-depth__tag--flow .fqp-depth__tag-text {
  color: $white;
}

.fqp-depth__tag--mechanism {
  background: $primary-50;
  border-color: $primary-200;
}

.fqp-depth__tag--mechanism .fqp-depth__tag-text {
  color: $primary-deep;
}

.fqp-depth__tag--fact {
  background: $warning-bg;
  border-color: $warning;
}

.fqp-depth__tag--fact .fqp-depth__tag-text {
  color: $warning;
}

.fqp-depth__tag--unknown {
  background: $bg-soft;
  border-color: $line-strong;
}

.fqp-depth__tag--unknown .fqp-depth__tag-text {
  color: $ink-soft;
}

.fqp-depth__hint {
  font-size: $font-size-sm;
  color: $ink-soft;
  line-height: $lh-base;
}

.fqp-depth__hint.is-warn {
  color: $warning;
  font-weight: 600;
}

.fqp-depth__note {
  display: block;
  margin-top: 8rpx;
  font-size: $font-size-sm;
  color: $ink-mute;
  line-height: $lh-base;
}

/* ===== FB-3：传导链节点 + 箭头 =====
 * 纵向布局：节点全宽、箭头居中独占一行，避免长节点 + 箭头在 flex-wrap 下箭头孤悬行首 */
.fqp-chain {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6rpx;
  margin-bottom: 12rpx;
}

.fqp-chain__node {
  width: 100%;
  box-sizing: border-box;
  padding: 8rpx 16rpx;
  background: $bg-soft;
  border: 1rpx solid $line;
  border-radius: $r-xs;
}

.fqp-chain__node-text {
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.fqp-chain__arrow {
  align-self: center;
  font-size: $font-size-md;
  font-weight: 600;
  color: $primary;
  line-height: $lh-tight;
  padding: 2rpx 0;
}

.fqp-chain__short {
  display: block;
  font-size: $font-size-sm;
  color: $warning;
  line-height: $lh-base;
  margin-bottom: 8rpx;
}

.fqp-chain__empty {
  display: block;
  font-size: $font-size-sm;
  color: $ink-mute;
  line-height: $lh-base;
  margin-bottom: 8rpx;
}

/* ===== 结论与缺口 ===== */
.fqp-claims {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.fqp-claim {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}

.fqp-claim__text {
  flex: 1;
  min-width: 0;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.fqp-claim__text.is-blocked {
  color: $warning;
  font-weight: 600;
}

.fqp-missing {
  margin-bottom: 12rpx;
}

.fqp-missing__line {
  display: block;
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
}

.fqp-empty {
  display: block;
  font-size: $font-size-base;
  color: $ink-mute;
  line-height: $lh-base;
  margin-bottom: 12rpx;
}

/* ===== FB-5：Q4 固定三小块 ===== */
.fqp-pricing {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.fqp-pricing__cell {
  padding: 14rpx 16rpx;
  background: $bg-soft;
  border: 1rpx solid $line;
  border-radius: $r-xs;
}

.fqp-pricing__label {
  display: block;
  font-size: $font-size-sm;
  font-weight: 600;
  color: $primary;
  margin-bottom: 6rpx;
  line-height: $lh-tight;
}

.fqp-pricing__value {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.fqp-pricing__value.is-blocked {
  color: $warning;
  font-weight: 600;
}

/* ===== FB-7：来源标记 ===== */
.fqp-card__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  padding-top: 14rpx;
  margin-top: 4rpx;
  border-top: 1rpx solid $line-soft;
}

/* 来源折叠入口：整行可点，最小高度保证触控区充足 */
.fqp-source-toggle {
  width: 100%;
  min-height: 64rpx;
  display: flex;
  align-items: center;
}

.fqp-source-toggle__text {
  font-size: $font-size-sm;
  color: $primary;
  line-height: $lh-base;
}

.fqp-chips {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.fqp-chip {
  padding: 4rpx 14rpx;
  background: $primary-50;
  border: 1rpx solid $primary-100;
  border-radius: $r-xs;
}

.fqp-chip__text {
  font-size: $font-size-sm;
  color: $primary-deep;
  line-height: $lh-base;
}

.fqp-source-fallback {
  font-size: $font-size-sm;
  color: $ink-mute;
}

/* ===== FB-8：五问分歧提示块 ===== */
.fqp-conflicts {
  background: $warning-bg;
  border: 1rpx solid $warning;
  border-radius: $radius-base;
  padding: 20rpx 24rpx;
  margin-bottom: 20rpx;
}

.fqp-conflicts__title {
  display: block;
  font-size: $font-size-md;
  font-weight: 600;
  color: $warning;
  margin-bottom: 12rpx;
  line-height: $lh-base;
}

.fqp-conflict + .fqp-conflict {
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid $warning-soft;
}

.fqp-conflict__parties {
  display: block;
  font-size: $font-size-sm;
  font-weight: 600;
  color: $ink;
  margin-bottom: 4rpx;
  line-height: $lh-base;
}

.fqp-conflict__reason {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.fqp-conflict__resolution {
  display: block;
  font-size: $font-size-sm;
  color: $ink-soft;
  line-height: $lh-base;
  margin-top: 4rpx;
}

/* ===== FB-7：血缘行 ===== */
.fqp-lineage {
  padding: 12rpx 4rpx 4rpx;
}

.fqp-lineage__text {
  font-size: $font-size-sm;
  color: $ink-mute;
}
</style>
