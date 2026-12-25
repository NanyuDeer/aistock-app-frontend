/**
 * 首页自选股消息卡 —— 单实例 composable（仅 MainTabs 使用，非全局 store）
 *
 * 数据由两源合成（2026-10-14）：
 * - **股票集合与涨跌幅**：stock-trace 异动（沿用原口径，决定「哪些自选股上卡」）
 * - **卡内 5 类消息**：通知（异动/洞察/情报/预判/业绩，每类取最新一条标题）
 *
 * 为什么必须两源：5 类消息只存在于通知链路，而涨跌幅/主因只存在于 stock-trace；
 * 单靠任一源都无法同时满足「按股票聚合 5 类消息」与「展示涨跌幅」。
 *
 * stock-trace 侧口径完全复用既有消费者（monitor.vue / insight.vue / AlertContent.vue）：
 * filter(isUnattributableMovement) → dedupeDailyMovements → 倒序。
 * 只弹「当前登录用户自选股」的消息卡：后端对未登录/失效 token 会把 /cn/favorites/movements
 * 降级为全市场异动（HTTP 200），所以前端必须自己按自选股过滤，非自选股不弹。
 * 未登录 / 自选股尚未就绪 → 卡片为空，悬浮层自然不渲染。
 */
import { computed, ref } from 'vue'
import { stockTraceApi, type StockTraceEvent } from '@/shared/api/modules/stockTrace'
import {
  notificationApi,
  type NotificationCategory,
  type UserNotification,
} from '@/shared/api/modules/notifications'
import {
  dedupeDailyMovements,
  isUnattributableMovement,
} from '@/modules/favorites/components/insightCards'
import { formatTime } from '@/shared/utils/datetime'
import { isTradingTime } from '@/shared/utils/tradingTime'
import { storage, STORAGE_KEYS } from '@/shared/utils/storage'
import { useUserStore } from '@/shared/store/modules/user'
import { useFavoritesStore } from '@/shared/store/modules/favorites'

/** 卡内 5 类消息的固定展示顺序（用户可见措辞） */
export const ALERT_CATEGORY_ORDER: NotificationCategory[] = [
  'price_movement',
  'insight',
  'stock_info',
  'forecast',
  'performance_report',
]

/** 分类 → 中文标签（本地措辞，与铃铛面板的标签各自独立） */
export const ALERT_CATEGORY_LABEL: Record<NotificationCategory, string> = {
  price_movement: '异动',
  insight: '洞察',
  stock_info: '情报',
  forecast: '预判',
  performance_report: '业绩',
}

/** stock-trace 单条异动（内部中间模型） */
export interface StockAlertItem {
  eventId: string
  symbol: string
  stockName: string
  direction: 'up' | 'down'
  changePct: number
  /** 主因三段式兜底后的文案 */
  causeText: string
  /** 展示用时间：同日 HH:mm，跨日 MM-DD HH:mm */
  timeText: string
  isLimitUp: boolean
  sortTime: number
}

/** 卡内单类消息行 */
export interface StockAlertCategoryRow {
  key: NotificationCategory
  label: string
  /** 该类最新一条消息的标题 */
  title: string
  /** 该类消息条数 */
  count: number
}

/** 展示层模型：一只股票一张卡 */
export interface StockAlertCard {
  symbol: string
  stockName: string
  direction: 'up' | 'down'
  changePct: number
  isLimitUp: boolean
  /** 展示用时间（取异动时刻） */
  timeText: string
  /** 5 类消息行（仅含有消息的类，按 ALERT_CATEGORY_ORDER 排序） */
  rows: StockAlertCategoryRow[]
  /** 该股票全部消息条数 */
  totalCount: number
  /** 该股票未读消息条数 */
  unreadCount: number
  sortTime: number
  /** 该股票通知的最大时刻（判断「叉掉后有无新消息」用） */
  latestNotifyTime: number
}

/** 主因三段式兜底（与 AlertContent.fromMovement 同口径） */
function resolveCauseText(m: StockTraceEvent): string {
  if (m.primary_cause) return m.primary_cause
  if (m.movement_view?.primaryCandidate?.verdict) return m.movement_view.primaryCandidate.verdict
  if (m.analysis_status === 'completed') return '归因完成'
  if (m.analysis_status === 'processing') return '归因中'
  if (m.analysis_status === 'failed') return '归因失败'
  return '待归因'
}

function toItem(m: StockTraceEvent): StockAlertItem {
  // 活动时刻口径与 dedupeDailyMovements 一致：window_end_at ?? triggered_at
  const at = m.window_end_at ?? m.triggered_at
  return {
    eventId: m.event_id,
    symbol: m.symbol,
    stockName: m.stock_name,
    direction: m.direction,
    changePct: m.change_pct,
    causeText: resolveCauseText(m),
    timeText: formatTime(at),
    isLimitUp: m.is_limit_up === true,
    sortTime: at ? new Date(at).getTime() : 0,
  }
}

function notificationTime(n: UserNotification): number {
  const at = n.occurredAt || n.createdAt
  return at ? new Date(at).getTime() : 0
}

/**
 * 纯函数：stock-trace 异动 + 通知 → 按股票聚合的卡片。
 * 通知按 symbol 分组，每类只保留最新一条标题；只输出有消息的类。
 */
export function buildAlertCards(
  items: StockAlertItem[],
  notifications: UserNotification[],
): StockAlertCard[] {
  const bySymbol = new Map<string, UserNotification[]>()
  for (const n of notifications) {
    if (!n.symbol) continue
    const bucket = bySymbol.get(n.symbol)
    if (bucket) bucket.push(n)
    else bySymbol.set(n.symbol, [n])
  }

  return items.map((item) => {
    const list = bySymbol.get(item.symbol) ?? []
    const rows: StockAlertCategoryRow[] = []
    for (const key of ALERT_CATEGORY_ORDER) {
      const bucket = list.filter((n) => n.category === key)
      if (!bucket.length) continue
      const latest = bucket.reduce((a, b) => (notificationTime(b) > notificationTime(a) ? b : a))
      rows.push({ key, label: ALERT_CATEGORY_LABEL[key], title: latest.title, count: bucket.length })
    }
    return {
      symbol: item.symbol,
      stockName: item.stockName,
      direction: item.direction,
      changePct: item.changePct,
      isLimitUp: item.isLimitUp,
      timeText: item.timeText,
      rows,
      totalCount: list.length,
      unreadCount: list.filter((n) => !n.readAt).length,
      sortTime: item.sortTime,
      latestNotifyTime: list.reduce((max, n) => Math.max(max, notificationTime(n)), 0),
    }
  })
}

export function useStockAlerts(pollIntervalMs = 60_000) {
  const items = ref<StockAlertItem[]>([])
  const notifications = ref<UserNotification[]>([])
  const loading = ref(false)
  const userStore = useUserStore()
  const favoritesStore = useFavoritesStore()
  /**
   * symbol → 叉掉时刻（ms）。持久化到本地存储：重启后仍不显示旧消息；
   * 该股票出现比叉掉时刻更新的异动/通知后，卡片自动重新出现。
   */
  const dismissedAt = ref<Record<string, number>>(loadDismissedAt())

  function loadDismissedAt(): Record<string, number> {
    const raw = storage.get<Record<string, number>>(STORAGE_KEYS.STOCK_ALERT_DISMISSED_AT)
    return raw && typeof raw === 'object' ? raw : {}
  }

  function persistDismissedAt(): void {
    storage.set(STORAGE_KEYS.STOCK_ALERT_DISMISSED_AT, dismissedAt.value)
  }

  /** 拉取最近异动（首页口径：与 AlertContent.vue 一致，**不传** visible_only/since）
   *  + 最近通知（卡内 5 类消息来源）。两请求并发，通知失败时降级为空（不阻塞异动展示）。 */
  async function fetchRecent(): Promise<void> {
    // 未登录直接跳过：/cn/favorites/movements 对未登录会降级返回全市场异动（200），
    // 拉回来也会被自选股过滤掉，避免无意义请求（通知接口未登录也是 401）
    if (!userStore.isLoggedIn()) {
      items.value = []
      notifications.value = []
      return
    }
    loading.value = true
    try {
      const [tracePage, notifyPage] = await Promise.all([
        stockTraceApi.list(20),
        notificationApi.list({ limit: 50 }).catch(() => null),
      ])
      items.value = dedupeDailyMovements(
        (tracePage.items ?? []).filter((m) => !isUnattributableMovement(m)),
      )
        .map(toItem)
        .sort((a, b) => b.sortTime - a.sortTime)
      notifications.value = notifyPage?.items ?? []
    } catch {
      // 未登录 / 网络失败：静默给空列表，不阻塞首页
      items.value = []
      notifications.value = []
    } finally {
      loading.value = false
    }
  }

  /**
   * 悬浮层用：按股票聚合的卡片，只保留当前登录用户自选股的卡片（不是自选股则不弹）。
   * - 未登录 → 不弹（自选股需登录）
   * - 自选股数据尚未对当前登录态加载完成 → 不弹（避免把缓存里的旧/他人自选股当成本人自选）
   * 叉掉过的股票仅在其消息全部不比叉掉时刻新时隐藏（新消息 → 重现）
   */
  const cards = computed<StockAlertCard[]>(() => {
    if (!userStore.isLoggedIn()) return []
    if (!favoritesStore.hasCurrentData()) return []
    const favoriteSymbols = new Set(favoritesStore.stocks.map((stock) => stock.symbol))
    return buildAlertCards(items.value, notifications.value).filter((card) => {
      if (!favoriteSymbols.has(card.symbol)) return false
      const at = dismissedAt.value[card.symbol]
      if (at === undefined) return true
      return Math.max(card.sortTime, card.latestNotifyTime) > at
    })
  })

  /** 该股票是否有叉掉记录（不代表当前不可见：出现新消息后会重新可见） */
  function isDismissed(symbol: string): boolean {
    return dismissedAt.value[symbol] !== undefined
  }

  /** 关闭某只股票的整张卡：记录叉掉时刻并持久化；该股票出现更新消息后重新弹出 */
  function dismiss(symbol: string): void {
    dismissedAt.value = { ...dismissedAt.value, [symbol]: Date.now() }
    persistDismissedAt()
  }

  /** 一键关闭：把当前所有卡片（含被堆叠遮挡的）逐股记录叉掉时刻并持久化，新消息到达后重现 */
  function dismissAll(): void {
    const now = Date.now()
    const next = { ...dismissedAt.value }
    for (const card of cards.value) next[card.symbol] = now
    dismissedAt.value = next
    persistDismissedAt()
  }

  let timer: ReturnType<typeof setInterval> | null = null

  /** 仅交易时段轮询（与 AlertContent 同口径，避免非盘中空转） */
  function startPolling(): void {
    stopPolling()
    if (!isTradingTime()) return
    timer = setInterval(() => {
      void fetchRecent()
    }, pollIntervalMs)
  }

  function stopPolling(): void {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  return {
    items,
    notifications,
    cards,
    loading,
    dismissedAt,
    fetchRecent,
    dismiss,
    dismissAll,
    isDismissed,
    startPolling,
    stopPolling,
  }
}
