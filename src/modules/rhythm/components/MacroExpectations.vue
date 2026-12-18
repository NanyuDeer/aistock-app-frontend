<template>
  <view class="macro">
    <Card title="宏观预期" :subtitle="cutoff ? date + ' 日末回看 · 不含补跑' : '最新观测 · 北京时间'">
      <template #extra>
        <text class="action" @tap="load">{{ loading ? '加载中' : '刷新' }}</text>
      </template>
      <text v-if="failed" class="hint">宏观预期暂不可用，请稍后刷新</text>
      <text v-else-if="!loading && !items.length" class="hint">暂无可用观测</text>
      <view v-else-if="items.length">
        <view class="line labels"><text>指标 / 统计期</text><text>一致预期</text><text>较上次</text></view>
        <view v-for="row in visible" :key="row.indicator" class="reading">
          <view class="line">
            <view class="identity">
              <text class="name">{{ row.name }}</text>
              <view class="meta">
                <text>{{ row.period }}</text>
                <text v-if="row.isBackfill" class="badge">补跑</text>
              </view>
            </view>
            <text v-if="row.forecast == null" class="hint">无一致预期</text>
            <text v-else class="value">{{ row.forecast }}{{ row.unit || '' }}</text>
            <text :class="['revision', row.revision]">{{ changes[row.revision] }}</text>
          </view>
          <view v-if="row.forecast != null && row.actual != null && row.gap != null" class="comparison">
            实际 {{ row.actual }}{{ row.unit || '' }} vs 预期 {{ row.forecast }}{{ row.unit || '' }}
            <text class="gap">差值 {{ row.gap > 0 ? '+' : '' }}{{ row.gap }}{{ row.unit === '%' ? ' 个百分点' : (row.unit || '') }}</text>
          </view>
          <text class="updated" :class="{ stale: stale(row) }">最后更新：{{ shanghaiTime(row.observedAt) }}{{ stale(row) ? ' · 超过24小时' : '' }}</text>
        </view>
        <view v-if="items.length > 3" class="toggle" @tap="expanded = !expanded">
          {{ expanded ? '收起' : '查看全部 ' + items.length + ' 项指标' }}
        </view>
      </view>
    </Card>
  </view>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import Card from '@/shared/components/Card.vue'
import { getMacroExpectations, type MacroReading } from '@/shared/api/modules/macro'
import { shanghaiDateString } from '@/shared/utils/tradingTime'

const props = defineProps<{ date: string; refresh: number }>()
const changes = { up: '↑上修', down: '↓下修', flat: '持平', insufficient: '样本不足' }
const items = ref<MacroReading[]>([])
const expanded = ref(false)
const failed = ref(false)
const loading = ref(false)
const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 60_000)
onUnmounted(() => clearInterval(timer))

const cutoff = computed(() => props.date && props.date < shanghaiDateString(new Date(now.value))
  ? props.date + 'T23:59:59.999+08:00' : undefined)
const visible = computed(() => expanded.value ? items.value : items.value.slice(0, 3))
function shanghaiTime(iso: string): string {
  return new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')
}
function stale(row: MacroReading): boolean {
  const at = cutoff.value ? Date.parse(cutoff.value) : now.value
  return at - Date.parse(row.observedAt) > 86_400_000
}

let sequence = 0
async function load() {
  const requestId = ++sequence
  failed.value = false
  loading.value = true
  try {
    const data = await getMacroExpectations(cutoff.value)
    if (sequence === requestId) {
      items.value = data.items.slice().sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
    }
  } catch {
    if (sequence === requestId) failed.value = true
  } finally {
    if (sequence === requestId) loading.value = false
  }
}
watch([cutoff, () => props.refresh], () => {
  items.value = []
  expanded.value = false
  void load()
}, { immediate: true })
</script>

<style lang="scss" scoped>
@import '@/shared/styles/variables.scss';
.macro { margin-bottom: 20rpx; font-size: $font-size-sm; color: $ink; font-variant-numeric: tabular-nums; }
.action, .toggle { color: $primary-600; padding: 12rpx 0; }
.toggle { text-align: center; border-top: 2rpx solid $line-soft; padding-bottom: 0; }
.line { display: flex; align-items: center; text-align: right; }
.line > :first-child { flex: 1; min-width: 0; text-align: left; }
.line > :nth-child(2) { width: 154rpx; }
.line > :last-child { width: 120rpx; }
.labels, .meta, .updated, .hint, .insufficient { color: $ink-soft; font-size: $font-size-xs; }
.labels { padding-bottom: 12rpx; }
.reading { border-top: 2rpx solid $line-soft; padding: 20rpx 0; }
.name, .value { font-weight: 600; font-size: $font-size-base; }
.meta { margin-top: 6rpx; display: flex; align-items: center; }
.badge { margin-left: 12rpx; background: $primary-50; color: $primary-600; padding: 0 8rpx; border-radius: $r-xs; }
.up { color: $up; }
.down { color: $down; }
.updated { display: inline-block; margin-top: 10rpx; }
.stale { background: $warning-soft; border-left: 6rpx solid $warning; padding: 4rpx 10rpx; }
.comparison { margin-top: 12rpx; color: $ink-soft; }
.gap { display: inline-block; margin-left: 16rpx; }
</style>
