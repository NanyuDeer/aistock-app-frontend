import type {
  RhythmLedgerItem,
  RhythmMainlineSnapshot,
  RhythmPositionLedger,
} from '@/shared/api/modules/agent'

/**
 * 用本卡最新主线快照刷新继承账本的 mainline 行（2026-12-10）。
 *
 * 背景：morning/midday/tail 的仓位账本整体继承收盘定档卡，而 `mainline_snapshot`
 * 用新数据重算。收盘定档 17:30 取不到当日板块日线（Tushare 19:20/21:00 才更新），
 * 账本会写「数据不可用」；盘中数据补齐后快照已确认主线成立，但账本行仍是旧结论，
 * 用户一整天都看到「主线数据不可用」（生产 12-02 实测：半导体 +11.19% 被遮）。
 *
 * 本函数只改主线行的展示文案，**不改 final_index / mainline_state**——仓位仍按
 * 收盘定档结论，effect 末尾明确注明，避免把「盘中刷新」误读为「盘中加仓」。
 * 旧报告（无 mainline_snapshot 或无 mainline_state）原样返回，零变化。
 */
export function mergeMainlineSnapshot(
  items: RhythmLedgerItem[],
  ledgerState: RhythmPositionLedger['mainline_state'],
  snapshot: RhythmMainlineSnapshot | null | undefined,
): RhythmLedgerItem[] {
  if (!snapshot || !snapshot.state) return items
  if (!ledgerState || snapshot.state === ledgerState) return items
  const idx = items.findIndex((item) => item.key === 'mainline')
  if (idx < 0) return items

  const established = snapshot.state === 'established'
  const valueText = established
    ? `${snapshot.name || '主线'}（成立·${snapshot.strength === 'strong' ? '强' : '弱'}）`
    : snapshot.state === 'none'
      ? '无清晰主线'
      : '板块数据不足'
  const judgement = established
    ? snapshot.strength === 'strong'
      ? '成立·强'
      : '成立·弱'
    : snapshot.state === 'none'
      ? '没有出现'
      : '数据不可用'
  const status: RhythmLedgerItem['status'] = established
    ? 'neutral'
    : snapshot.state === 'none'
      ? 'blocking'
      : 'missing'

  return items.map((item, i) =>
    i === idx
      ? {
          ...item,
          value_text: valueText,
          judgement,
          status,
          effect: `${item.effect}（盘中已更新；仓位仍按收盘定档结论）`,
        }
      : item,
  )
}
