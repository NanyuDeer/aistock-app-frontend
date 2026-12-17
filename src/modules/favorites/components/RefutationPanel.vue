<template>
  <view class="review">
    <view class="heading">
      <text>独立反证</text>
      <text v-if="report" class="badge" :class="report.overall_verdict">{{ labels[report.overall_verdict] }}</text>
    </view>
    <view v-if="runs && runs.length > 1" class="history">
      <text v-for="(run,i) in runs" :key="run.run_id" class="link" :class="{ active: i === index }"
        @tap="select(i)">{{ time(run.created_at) }} · {{ run.report ? labels[run.report.overall_verdict] : '失败' }}</text>
    </view>
    <text v-if="runs === null">反证记录暂时无法读取</text>
    <text v-else-if="!runs.length">暂无反证记录</text>
    <text v-else-if="!report">本次反证运行失败</text>
    <view v-else>
      <view v-if="report.overall_verdict === 'upheld'">未发现明显反证</view>
      <view>{{ report.overall_reason }}</view>
      <view class="muted">
        仅采用 {{ report.coverage.admitted }}/{{ report.coverage.total }} 条自有证据，未含搜索结果
        <view v-if="report.coverage.start && report.coverage.end">采集于 {{ time(report.coverage.start) }} 至 {{ time(report.coverage.end) }}</view>
        <view>快照截止 {{ time(report.coverage.cutoff) }}（北京时间）</view>
      </view>
      <view v-for="item in report.claim_refutations" :key="item.claim_id" class="issue">
        <view class="locate" @tap="locate(item.claim_id)">
          <text :class="item.verdict">{{ labels[item.verdict] }}</text> · {{ item.reason }}
          <text class="link"> 查看原句</text>
        </view>
        <view v-if="selected === item.claim_id" class="original">{{ item.statement }}</view>
        <view v-if="item.alternative" class="alternative">也可能是{{ item.alternative }}</view>
        <view v-for="id in item.evidence_ids" :key="id" class="link" @tap="toggle(id,item.claim_id)">
          {{ source(id)?.title || id }} ›
          <view v-if="opened === item.claim_id + id" class="details">{{ describe(id) }}</view>
        </view>
      </view>
      <view v-for="id in overallOnly" :key="id" class="link" @tap="toggle(id,'')">
        整体依据 · {{ source(id)?.title || id }} ›
        <view v-if="opened === id" class="details">{{ describe(id) }}</view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { StockReview } from '@/shared/api/modules/stockTrace'
import { formatShanghaiDateTime as time } from '@/shared/utils/datetime'
const props = defineProps<{ runs: StockReview[] | null }>()
const emit = defineEmits<{ (e: 'locate', id: string): void }>()
const labels = { overturned: '被推翻', weakened: '被削弱', upheld: '成立', inconclusive: '无法判断', unknown: '待核实' }
const index = ref(0)
const selected = ref('')
const opened = ref('')
const report = computed(() => props.runs?.[index.value]?.report)
const overallOnly = computed(() => {
  const cited = new Set(report.value?.claim_refutations.flatMap(item => item.evidence_ids))
  return report.value?.evidence_ids.filter(id => !cited.has(id)) ?? []
})
const source = (id: string) => report.value?.evidence.find(e => e.source_id === id)
function describe(id: string) {
  const e = source(id)
  return e ? e.content + ' · 发生于 ' + time(e.occurred_at) + ' · 采集于 ' + time(e.captured_at) + ' · ' + id : '来源不可用'
}
function toggle(id: string, claim: string) {
  opened.value = opened.value === claim + id ? '' : claim + id
}
function locate(id: string) {
  selected.value = selected.value === id ? '' : id
  emit('locate', selected.value)
}
function select(i: number) {
  index.value = i
  opened.value = ''
  locate('')
}
</script>
<style scoped>
.review { margin: 24rpx 0; padding: 28rpx; background: #fff; border-radius: 24rpx; color: #283346; font-size: 27rpx; line-height: 1.65; overflow-wrap: anywhere; }
.heading { display: flex; justify-content: space-between; align-items: center; font-size: 32rpx; font-weight: 600; margin-bottom: 14rpx; }
.badge { font-size: 26rpx; border-radius: 12rpx; padding: 4rpx 16rpx; background: #f1f4f8; }
.overturned { color: #b01828; font-weight: bold; }
.badge.overturned { background: #b01828; color: white; }
.weakened { color: #995000; }
.upheld { color: #166562; }
.inconclusive, .unknown, .muted { color: #59667a; }
.muted, .link { font-size: 24rpx; margin-top: 10rpx; }
.link { color: #305c99; padding: 7rpx 0; }
.history { display: flex; gap: 16rpx; overflow-x: auto; white-space: nowrap; margin-bottom: 12rpx; }
.active { border-bottom: 3rpx solid #305c99; }
.issue { border-top: 1rpx solid #e2e7ee; padding-top: 20rpx; margin-top: 20rpx; }
.original, .details { padding: 16rpx; margin: 10rpx 0; border-radius: 10rpx; background: #fff2ce; color: #303949; }
.details { background: #f2f6fb; }
.alternative { margin-top: 12rpx; color: #48596c; }
</style>
