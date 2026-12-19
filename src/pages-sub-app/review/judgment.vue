<template>
  <SubPageCard2 title="研判详情" no-chat-bar>
    <view class="jd-page">
      <view v-if="loading" class="jd-state">
        <LoadingState text="加载研判" />
      </view>

      <view v-else-if="error" class="jd-state">
        <EmptyState title="研判暂时不可用" :description="error" icon="cloud-off-line" />
        <Button type="ghost" @click="load">重新加载</Button>
      </view>

      <view v-else-if="!payload" class="jd-state">
        <EmptyState title="暂无研判数据" :description="emptyDescription" />
      </view>

      <template v-else>
        <view class="jd-head">
          <text class="jd-head__date">{{ displayDate }}</text>
        </view>

        <!-- 后端无当日报告时会降级返回最近一份：必须让用户知道看的不是所选日 -->
        <view v-if="mismatchText" class="jd-mismatch">
          <text class="jd-mismatch__text">{{ mismatchText }}</text>
        </view>

        <!-- 报告权威结论：顶部先给用户最终结论/状态/主因/置信度/验证日（旧 payload 无数据时不渲染） -->
        <view v-if="conclusion.visible" class="jd-conclusion">
          <view class="jd-conclusion__head">
            <text class="jd-conclusion__title">研判结论</text>
            <view class="jd-conclusion__tag" :class="`jd-conclusion__tag--${conclusion.statusTone}`">
              <text class="jd-conclusion__tag-text">{{ conclusion.statusLabel }}</text>
            </view>
          </view>
          <text v-if="conclusion.thesis" class="jd-conclusion__thesis">{{ conclusion.thesis }}</text>
          <view class="jd-conclusion__meta">
            <text class="jd-conclusion__meta-item">{{ conclusion.primaryLine }}</text>
            <text v-if="conclusion.confidenceLabel" class="jd-conclusion__meta-item">
              置信度：{{ conclusion.confidenceLabel }}
            </text>
            <text v-if="conclusion.verifyAtLabel" class="jd-conclusion__meta-item">
              验证日：{{ conclusion.verifyAtLabel }}
            </text>
          </view>
          <text v-if="conclusion.hypothesisNote" class="jd-conclusion__note">
            {{ conclusion.hypothesisNote }}
          </text>
        </view>

        <view v-if="crossLine" class="jd-cross">
          <text class="jd-cross__label">跨期观察</text>
          <text class="jd-cross__text">{{ crossLine }}</text>
        </view>

        <!-- 页面顺序：五问 → 反对意见 → 来源/血缘 -->
        <FiveQuestionsPanel :payload="payload" />

        <JudgmentRefutationBlock :payload="payload" />

        <view v-if="notifyText" class="jd-notify">
          <text class="jd-notify__title">收盘提示</text>
          <text class="jd-notify__text">{{ notifyText }}</text>
        </view>

        <view class="jd-sources">
          <text class="jd-sources__title">来源与血缘</text>
          <text class="jd-sources__line">{{ lineage || '上游研判：无' }}</text>
          <view v-if="sources.length">
            <!-- 来源默认折叠：避免几十条来源把页面拉超长 -->
            <view class="jd-sources__toggle" @tap="sourcesExpanded = !sourcesExpanded">
              <text class="jd-sources__toggle-text">来源 {{ sources.length }} 条 · {{ sourcesExpanded ? '收起 ▴' : '展开 ▾' }}</text>
            </view>
            <view v-if="sourcesExpanded" class="jd-source-list">
              <view v-for="(source, idx) in sources" :key="source.evidence_id || idx" class="jd-source">
                <text class="jd-source__title">{{ sourceTitle(source) }}</text>
                <text class="jd-source__meta">{{ sourceDetailText(source) }}</text>
              </view>
            </view>
          </view>
          <text v-else class="jd-sources__line">来源：本日冻结快照</text>
          <text v-if="ledgerEntries" class="jd-sources__line">证据账本：{{ ledgerEntries }} 条</text>
        </view>

        <text class="jd-disclaimer">以上内容不构成投资建议</text>
      </template>
    </view>
  </SubPageCard2>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import SubPageCard2 from '@/shared/components/SubPageCard2.vue'
import LoadingState from '@/shared/components/LoadingState.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import Button from '@/shared/components/Button.vue'
import { reviewReportApi } from '@/shared/api/modules/review'
import type { FiveQuestionsPayload } from '@/shared/api/modules/review'
import FiveQuestionsPanel from './components/FiveQuestionsPanel.vue'
import JudgmentRefutationBlock from './components/JudgmentRefutationBlock.vue'
import {
  conclusionSummary,
  crossPeriodText,
  humanizeNotification,
  normalizeFiveQuestions,
  parentJudgmentText,
  sourceDetailText,
  sourceTitle,
} from './judgmentDisplay'

/** 交易日期格式校验：避免奇怪参数打后端或拼出异常请求 */
const REVIEW_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

const date = ref('')
const dateInvalid = ref(false)
const loading = ref(true)
const error = ref('')
const payload = ref<FiveQuestionsPayload | null>(null)
/** 报告行自身日期（five_questions.date 缺失时的兜底，用于日期错配提示） */
const rowDate = ref('')
/** 底部来源列表默认折叠，点击展开/收起 */
const sourcesExpanded = ref(false)

const reportDate = computed(() => (payload.value?.date || rowDate.value || '').trim())
const displayDate = computed(() => reportDate.value || date.value || '研判')
const mismatchText = computed(() => {
  if (!date.value || !reportDate.value) return ''
  if (reportDate.value === date.value) return ''
  return `当日暂无研判，当前展示最近一份：${reportDate.value}`
})
const emptyDescription = computed(() =>
  dateInvalid.value ? '日期参数无效，无法读取研判' : '该日研判暂无五问数据',
)
const conclusion = computed(() => conclusionSummary(payload.value))
const crossLine = computed(() => crossPeriodText(payload.value?.cross_period))
const notifyText = computed(() => humanizeNotification(payload.value?.notification))
const lineage = computed(() => parentJudgmentText(payload.value))
const sources = computed(() => payload.value?.sources ?? [])
const ledgerEntries = computed(() => payload.value?.evidence_ledger?.entries ?? 0)

async function load(): Promise<void> {
  if (!date.value) {
    payload.value = null
    error.value = ''
    rowDate.value = ''
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const row = await reviewReportApi.getByDate(date.value)
    rowDate.value = typeof row?.report_date === 'string' ? row.report_date : ''
    // 旧报告行只有旧字段：normalizeFiveQuestions 对缺失/非法 five_questions 返回 null → 空态
    payload.value = normalizeFiveQuestions(row?.content?.five_questions)
  } catch (e: unknown) {
    const err = e as { errMsg?: string; message?: string } | null
    error.value = err?.errMsg || err?.message || '请稍后重试'
    payload.value = null
    rowDate.value = ''
  } finally {
    loading.value = false
  }
}

onLoad((options) => {
  const raw = typeof options?.date === 'string' ? options.date : ''
  let value = raw
  try {
    value = decodeURIComponent(raw)
  } catch {
    value = raw
  }
  const trimmed = value.trim()
  if (!trimmed) {
    date.value = ''
    dateInvalid.value = false
  } else if (!REVIEW_DATE_RE.test(trimmed)) {
    // 非法日期不请求后端，直接给明确错误提示
    date.value = ''
    dateInvalid.value = true
  } else {
    date.value = trimmed
    dateInvalid.value = false
  }
  void load()
})
</script>

<style lang="scss" scoped>
.jd-page {
  padding: 24rpx 24rpx 48rpx;
}

.jd-state {
  padding: 80rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
}

.jd-head {
  display: flex;
  align-items: baseline;
  padding: 8rpx 4rpx 20rpx;
}

.jd-head__date {
  font-size: $font-size-xl;
  font-weight: 700;
  color: $ink;
  line-height: $lh-tight;
}

/* 日期错配提示条：醒目但克制（告警浅底 + 左边框，不用大红块） */
.jd-mismatch {
  background: $warning-bg;
  border: 1rpx solid $warning-soft;
  border-left: 6rpx solid $warning;
  border-radius: $r-xs;
  padding: 14rpx 20rpx;
  margin-bottom: 20rpx;
}

.jd-mismatch__text {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

/* 研判结论（报告权威结论块）：页面最重要的结论卡片，品牌色左边框强调 */
.jd-conclusion {
  background: $bg-card;
  border: 1rpx solid $primary-100;
  border-left: 6rpx solid $primary;
  border-radius: $radius-base;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
}

.jd-conclusion__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 14rpx;
}

.jd-conclusion__title {
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
  line-height: $lh-base;
}

.jd-conclusion__tag {
  flex-shrink: 0;
  padding: 4rpx 16rpx;
  border-radius: $r-xs;
  border: 1rpx solid transparent;
}

.jd-conclusion__tag-text {
  font-size: $font-size-sm;
  font-weight: 600;
  line-height: $lh-tight;
}

.jd-conclusion__tag--confirmed {
  background: $primary-50;
  border-color: $primary-200;
}

.jd-conclusion__tag--confirmed .jd-conclusion__tag-text {
  color: $primary;
}

.jd-conclusion__tag--hypothesis {
  background: $warning-bg;
  border-color: $warning-soft;
}

.jd-conclusion__tag--hypothesis .jd-conclusion__tag-text {
  color: $warning;
}

.jd-conclusion__tag--insufficient,
.jd-conclusion__tag--neutral {
  background: $bg-soft;
  border-color: $line-strong;
}

.jd-conclusion__tag--insufficient .jd-conclusion__tag-text,
.jd-conclusion__tag--neutral .jd-conclusion__tag-text {
  color: $ink-soft;
}

.jd-conclusion__thesis {
  display: block;
  font-size: $font-size-lg;
  font-weight: 600;
  color: $ink;
  line-height: $lh-base;
  margin-bottom: 14rpx;
  white-space: pre-wrap;
}

.jd-conclusion__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 16rpx;
}

.jd-conclusion__meta-item {
  font-size: $font-size-sm;
  color: $ink-soft;
  line-height: $lh-base;
}

.jd-conclusion__note {
  display: block;
  margin-top: 10rpx;
  font-size: $font-size-sm;
  color: $warning;
  line-height: $lh-base;
}

.jd-cross {
  background: $primary-50;
  border: 1rpx solid $primary-100;
  border-radius: $radius-base;
  padding: 18rpx 24rpx;
  margin-bottom: 20rpx;
}

.jd-cross__label {
  display: block;
  font-size: $font-size-sm;
  font-weight: 600;
  color: $primary;
  margin-bottom: 6rpx;
  line-height: $lh-tight;
}

.jd-cross__text {
  display: block;
  font-size: $font-size-base;
  color: $ink;
  line-height: $lh-base;
}

.jd-notify {
  background: $bg-card;
  border: 1rpx solid $line;
  border-radius: $radius-base;
  padding: 20rpx 28rpx;
  margin-bottom: 20rpx;
}

.jd-notify__title {
  display: block;
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
  margin-bottom: 10rpx;
  line-height: $lh-base;
}

.jd-notify__text {
  display: block;
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
  white-space: pre-wrap;
}

.jd-sources {
  background: $bg-card;
  border: 1rpx solid $line;
  border-radius: $radius-base;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
}

.jd-sources__title {
  display: block;
  font-size: $font-size-md;
  font-weight: 600;
  color: $ink;
  margin-bottom: 12rpx;
  line-height: $lh-base;
}

.jd-sources__line {
  display: block;
  font-size: $font-size-base;
  color: $ink-soft;
  line-height: $lh-base;
  margin-bottom: 8rpx;
}

/* 来源折叠入口：整行可点，最小高度保证触控区充足 */
.jd-sources__toggle {
  min-height: 64rpx;
  display: flex;
  align-items: center;
  margin-bottom: 8rpx;
}

.jd-sources__toggle-text {
  font-size: $font-size-base;
  color: $primary;
  line-height: $lh-base;
}

.jd-source-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.jd-source {
  padding: 14rpx 16rpx;
  background: $bg-soft;
  border: 1rpx solid $line;
  border-radius: $r-xs;
}

.jd-source__title {
  display: block;
  font-size: $font-size-base;
  font-weight: 600;
  color: $ink;
  line-height: $lh-base;
}

.jd-source__meta {
  display: block;
  margin-top: 4rpx;
  font-size: $font-size-sm;
  color: $ink-mute;
  line-height: $lh-base;
}

.jd-disclaimer {
  display: block;
  padding: 16rpx 0 8rpx;
  text-align: center;
  font-size: $font-size-base;
  color: $ink-mute;
  line-height: $lh-base;
}
</style>
