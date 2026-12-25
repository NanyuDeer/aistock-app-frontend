/**
 * useStockAlerts 关闭持久化语义：
 * - 叉掉（单卡/一键全部）后写入「symbol → 叉掉时刻」并持久化，重启后仍不显示；
 * - 该股票出现比叉掉时刻更新的消息（异动或通知）后，卡片重新出现。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { buildAlertCards, useStockAlerts, type StockAlertItem } from './useStockAlerts'
import type { UserNotification } from '@/shared/api/modules/notifications'
import { useUserStore } from '@/shared/store/modules/user'
import { useFavoritesStore } from '@/shared/store/modules/favorites'

// ── API 桩：数据由测试直接喂给 fetchRecent 的两个来源 ──
const traceList = vi.fn()
const notifyList = vi.fn()
const stockGetFavorites = vi.fn()
const stockGetCoreQuotes = vi.fn()

vi.mock('@/shared/api/modules/stockTrace', () => ({
  stockTraceApi: { list: (...a: unknown[]) => traceList(...a) },
}))
vi.mock('@/shared/api/modules/notifications', () => ({
  notificationApi: { list: (...a: unknown[]) => notifyList(...a) },
}))
// 自选股 store 拉取自选股列表/行情用的接口
vi.mock('@/shared/api/modules/stock', () => ({
  stockApi: {
    getFavorites: () => stockGetFavorites(),
    getCoreQuotes: (...a: unknown[]) => stockGetCoreQuotes(...a),
  },
}))
// 异动去重/过滤是另一模块的口径，本测试不关心：透传即可
vi.mock('@/modules/favorites/components/insightCards', () => ({
  dedupeDailyMovements: (arr: unknown[]) => arr,
  isUnattributableMovement: () => false,
}))

// ── uni storage 桩：内存 Map 模拟跨「重启」持久化 ──
let store: Record<string, unknown>
vi.stubGlobal('uni', {
  getStorageSync: (key: string) => (key in store ? store[key] : ''),
  setStorageSync: (key: string, value: unknown) => { store[key] = value },
  removeStorageSync: (key: string) => { delete store[key] },
})

const DISMISS_KEY = 'stock_alert_dismissed_at'

function makeItem(symbol: string, at: string): StockAlertItem {
  return {
    eventId: `e-${symbol}`,
    symbol,
    stockName: symbol,
    direction: 'up',
    changePct: 1,
    causeText: '主因',
    timeText: '09:30',
    isLimitUp: false,
    sortTime: new Date(at).getTime(),
  }
}

function makeNotification(symbol: string, at: string): UserNotification {
  return {
    id: `n-${symbol}-${at}`,
    category: 'stock_info',
    symbol,
    stockName: symbol,
    title: '情报标题',
    summary: '',
    targetPath: '',
    payload: {},
    occurredAt: at,
    createdAt: at,
    readAt: null,
  }
}

/** 模拟后端两源返回 */
function feed(items: StockAlertItem[], notifications: ReturnType<typeof makeNotification>[]): void {
  traceList.mockResolvedValue({ items: notifications.length || items.length ? items.map((i) => ({
    event_id: i.eventId,
    symbol: i.symbol,
    stock_name: i.stockName,
    direction: i.direction,
    change_pct: i.changePct,
    primary_cause: i.causeText,
    triggered_at: new Date(i.sortTime).toISOString(),
    window_end_at: null,
    is_limit_up: false,
    analysis_status: 'completed',
  })) : [] })
  notifyList.mockResolvedValue({ items: notifications })
}

/** 当前登录用户的自选股（默认两只；卡片只弹自选股内的股票） */
const FAVORITE_SYMBOLS = ['600519', '300750']

/** 登录并把当前用户自选股加载就绪（favoritesStore.hasCurrentData() === true） */
async function loginWithFavorites(symbols: string[] = FAVORITE_SYMBOLS): Promise<void> {
  store.token = 'test-token'
  stockGetFavorites.mockResolvedValue(symbols.map((symbol) => ({ symbol, name: `股${symbol}` })))
  stockGetCoreQuotes.mockResolvedValue([])
  useUserStore()
  await useFavoritesStore().fetchFavorites({ silent: true })
}

beforeEach(async () => {
  store = {}
  traceList.mockReset()
  notifyList.mockReset()
  stockGetFavorites.mockReset()
  stockGetCoreQuotes.mockReset()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-14T06:00:00Z'))
  setActivePinia(createPinia())
  await loginWithFavorites()
})

describe('buildAlertCards 最新消息时刻', () => {
  it('latestNotifyTime 取该股票通知的最大时刻', () => {
    const cards = buildAlertCards(
      [makeItem('600519', '2026-11-14T01:00:00Z')],
      [
        makeNotification('600519', '2026-11-14T02:00:00Z'),
        makeNotification('600519', '2026-11-14T03:30:00Z'),
      ],
    )
    expect(cards[0].latestNotifyTime).toBe(new Date('2026-11-14T03:30:00Z').getTime())
  })

  it('无通知时 latestNotifyTime 为 0', () => {
    const cards = buildAlertCards([makeItem('600519', '2026-11-14T01:00:00Z')], [])
    expect(cards[0].latestNotifyTime).toBe(0)
  })
})

describe('仅自选股才弹（非自选股 / 未登录 / 自选股未就绪不弹）', () => {
  it('已登录：只弹当前用户自选股的卡片，非自选股不弹', async () => {
    feed(
      [makeItem('600519', '2026-11-14T01:00:00Z'), makeItem('000002', '2026-11-14T01:10:00Z')],
      [
        makeNotification('600519', '2026-11-14T02:00:00Z'),
        makeNotification('000002', '2026-11-14T02:00:00Z'),
      ],
    )
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    expect(alerts.cards.value.map((c) => c.symbol)).toEqual(['600519'])
  })

  it('未登录：不弹且不请求异动/通知接口', async () => {
    store = {}
    setActivePinia(createPinia())
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [])
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(0)
    expect(traceList).not.toHaveBeenCalled()
    expect(notifyList).not.toHaveBeenCalled()
  })

  it('已登录但自选股数据尚未就绪：不弹（避免用旧缓存/他人自选当本人自选）', async () => {
    store = {}
    store.token = 'test-token'
    setActivePinia(createPinia())
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [])
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(0)
  })
})

describe('叉掉持久化 + 新消息重现', () => {
  it('叉掉后卡片消失，且叉掉时刻写入本地存储', async () => {
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [makeNotification('600519', '2026-11-14T02:00:00Z')])
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(1)

    alerts.dismiss('600519')
    expect(alerts.cards.value).toHaveLength(0)
    expect(store[DISMISS_KEY]).toEqual({ '600519': Date.parse('2026-11-14T06:00:00Z') })
  })

  it('模拟重启：从存储恢复叉掉记录，旧消息不再显示', async () => {
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [makeNotification('600519', '2026-11-14T02:00:00Z')])
    const first = useStockAlerts()
    await first.fetchRecent()
    first.dismiss('600519')

    // 重新实例化 = 应用重启（storage 桩内容保留）
    const second = useStockAlerts()
    await second.fetchRecent()
    expect(second.cards.value).toHaveLength(0)
  })

  it('叉掉后出现更新的通知 → 卡片重新显示', async () => {
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [makeNotification('600519', '2026-11-14T02:00:00Z')])
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    alerts.dismiss('600519')
    expect(alerts.cards.value).toHaveLength(0)

    // 轮询拉到叉掉之后产生的新通知
    vi.setSystemTime(new Date('2026-11-14T08:00:00Z'))
    feed(
      [makeItem('600519', '2026-11-14T01:00:00Z')],
      [
        makeNotification('600519', '2026-11-14T02:00:00Z'),
        makeNotification('600519', '2026-11-14T07:30:00Z'),
      ],
    )
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(1)
  })

  it('叉掉后仅有更新的异动（无新通知）→ 同样重新显示', async () => {
    feed([makeItem('600519', '2026-11-14T01:00:00Z')], [makeNotification('600519', '2026-11-14T02:00:00Z')])
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    alerts.dismiss('600519')

    feed(
      [makeItem('600519', '2026-11-14T09:00:00Z')],
      [makeNotification('600519', '2026-11-14T02:00:00Z')],
    )
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(1)
  })

  it('一键关闭：全部卡片持久隐藏，各股票分别记录时刻', async () => {
    feed(
      [makeItem('600519', '2026-11-14T01:00:00Z'), makeItem('300750', '2026-11-14T01:30:00Z')],
      [makeNotification('600519', '2026-11-14T02:00:00Z'), makeNotification('300750', '2026-11-14T02:10:00Z')],
    )
    const alerts = useStockAlerts()
    await alerts.fetchRecent()
    expect(alerts.cards.value).toHaveLength(2)

    alerts.dismissAll()
    expect(alerts.cards.value).toHaveLength(0)
    expect(Object.keys(store[DISMISS_KEY] as Record<string, number>).sort()).toEqual(['300750', '600519'])

    const second = useStockAlerts()
    await second.fetchRecent()
    expect(second.cards.value).toHaveLength(0)
  })
})
