/**
 * 研判详情页单测夹具（严格按 plan §1 five_questions 契约构造）。
 *
 * 仅作为单测/组件挂载夹具，不代表任何真实历史交易日结论；
 * 后端接入后以 `/api/agent/report/review/:date` 的真实响应为准。
 */
import type { FiveQuestionsPayload } from '@/shared/api/modules/review'

export const fiveQuestionsSample: FiveQuestionsPayload = {
  schema_version: 'five_questions.v1',
  date: '2026-12-17',
  judgment_id: 'review:2026-12-17',
  parent_judgment_ids: ['morning:2026-12-17'],
  judgment: { judgment_id: 'review:2026-12-17' },
  claims: [{ claim_id: 'claim_world_1', statement: '美联储降息预期升温' }],
  questions_view: [
    {
      key: 'world_change',
      title: '世界在变什么',
      status: 'confirmed',
      claims: [
        { claim_id: 'claim_world_1', statement: '美联储降息预期升温，美债 10Y 跌破 4.1%', status: 'confirmed' },
      ],
      missing: [],
      sources: ['EVID_1'],
    },
    {
      key: 'transmission',
      title: '怎么影响经济-产业-公司',
      status: 'confirmed',
      claims: [
        { claim_id: 'claim_trans_1', statement: '资金回流成长股，成长股估值修复', status: 'confirmed' },
      ],
      missing: [],
      sources: ['EVID_2'],
      transmission_depth: {
        depth: 'flow',
        self_assessed: true,
        chain: ['美联储降息预期升温', '美债收益率下行', '北向资金回流', '成长股估值修复'],
      },
    },
    {
      key: 'expectation',
      title: '市场形成了什么预期',
      status: 'insufficient',
      claims: [],
      missing: ['official_release_proof_unavailable', '官方首发证据来源尚未接入，本批不投影预期证据'],
      sources: [],
    },
    {
      key: 'pricing',
      title: '价格里反映多少',
      status: 'hypothesis',
      claims: [
        { claim_id: 'claim_pricing_1', statement: '价格已计入降息 25bp 的基准情形', status: 'hypothesis' },
      ],
      missing: [],
      sources: ['EVID_1'],
      pricing: {
        priced_in: '降息 25bp 的基准情形',
        not_priced_in: '若降息 50bp 的超预期部分',
        repricing_trigger: '点阵图显示明年少于 2 次降息',
      },
    },
    {
      key: 'regime_break',
      title: '什么会打破平衡',
      status: 'hypothesis',
      claims: [
        { claim_id: 'claim_regime_1', statement: '通胀数据超预期上行将打破当前宽松预期', status: 'hypothesis' },
      ],
      missing: [],
      sources: ['EVID_2'],
    },
  ],
  conflicts: [
    {
      kind: 'transmission_vs_pricing',
      parties: ['transmission', 'pricing'],
      resolution: '保留分歧并降级',
      reason: 'Q2 指向资金回流成长股，但 Q4 认为已充分反映降息预期',
    },
  ],
  refutation: {
    overall_verdict: 'weakened',
    overall_reason: '资金回流证据不足，成长股上涨也可能来自季末调仓',
    evidence_ids: ['EVID_1', 'EVID_2'],
    claim_refutations: [
      {
        claim_id: 'claim_trans_1',
        verdict: 'weakened',
        reason: '同期两融余额连续 5 日下降，资金未实际进场',
        evidence_ids: ['EVID_2'],
        alternative: '也可能只是季末考核前的被动调仓',
        invalid_if: {
          condition: '北向净流入连续 3 日为正',
          window: '3 个交易日',
          verify_at: '2026-12-22',
        },
      },
    ],
    coverage: {
      total: 12,
      admitted: 10,
      excluded: { unverified: 2 },
      start: '2026-12-17T01:00:00Z',
      end: '2026-12-17T07:00:00Z',
      cutoff: '2026-12-17T07:30:00Z',
    },
  },
  refutation_note: '仅基于 10 条自有证据，未含搜索结果',
  sources: [
    {
      evidence_id: 'EVID_1',
      kind: 'news',
      provider: 'cls',
      title: '央行开展 5000 亿元 MLF 操作',
      url: null,
      occurred_at: '2026-12-17T02:00:00Z',
      published_at: '2026-12-17T02:10:00Z',
      fetched_at: '2026-12-17T07:00:00Z',
      admission: 'ok',
      quality: 'high',
    },
    {
      evidence_id: 'EVID_2',
      kind: 'structured',
      provider: 'warehouse',
      title: '主板成交额与两融余额快照',
      url: null,
      occurred_at: '2026-12-17T07:00:00Z',
      published_at: '2026-12-17T07:05:00Z',
      fetched_at: '2026-12-17T07:10:00Z',
      admission: 'ok',
      quality: 'medium',
    },
  ],
  evidence_ledger: { entries: 14, source_ids: ['SEARCH_1'] },
  cross_period: {
    label: 'trend',
    window: 5,
    dates: ['2026-12-11', '2026-12-15', '2026-12-16', '2026-12-17'],
    missing_dates: ['2026-12-14'],
    reason: '过去 5 个交易日 3 次同一主因类别，判定为持续',
  },
  stop_check: { passed: true, checked: 2, failures: [], downgrade_hint: '' },
  notification: '【收盘溯源】2026-12-17：成长股修复，置信度 medium',
  shadow_audit: {
    shadow_status: 'valid',
    evidence_ledger_entries: 14,
    revision_events: 3,
    gap_rounds: 1,
    refutation_overall: 'upheld',
    stop_check_passed: true,
  },
}

/** 深拷贝夹具，避免用例间共享可变引用 */
export function makeFiveQuestionsPayload(
  overrides: Partial<FiveQuestionsPayload> = {},
): FiveQuestionsPayload {
  const base = JSON.parse(JSON.stringify(fiveQuestionsSample)) as FiveQuestionsPayload
  return { ...base, ...overrides }
}
