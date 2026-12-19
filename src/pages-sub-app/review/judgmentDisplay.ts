/**
 * 研判详情页（five_questions 契约）展示映射纯函数。
 *
 * 目标：
 * - 把机器字段/机器码统一映射成用户能读懂的中文（FB-1~FB-8 文案锁定在单测）；
 * - 容错解析后端加性字段（旧报告行没有 five_questions 时页面走空态）；
 * - 渲染前拦截 Q4 的精确百分比表述（FB-6），防止「已反映 70%」这类不可验证口径上屏。
 */
import { formatShanghaiDateTime } from '@/shared/utils/datetime'
import type {
  ClaimRefutationView,
  CrossPeriodView,
  FiveQuestionClaimView,
  FiveQuestionConflict,
  FiveQuestionKey,
  FiveQuestionSource,
  FiveQuestionView,
  FiveQuestionsAttribution,
  FiveQuestionsPayload,
  PricingThreeView,
  RefutationCoverage,
  RefutationInvalidIf,
  RefutationResultView,
  ShadowAuditView,
  StopCheckView,
  TransmissionDepthView,
} from '@/shared/api/modules/review'

/** 五问固定顺序与中文问句标题（FB-1） */
export const QUESTION_TITLES: ReadonlyArray<{ key: FiveQuestionKey; title: string }> = [
  { key: 'world_change', title: '世界在变什么' },
  { key: 'transmission', title: '怎么影响经济-产业-公司' },
  { key: 'expectation', title: '市场形成了什么预期' },
  { key: 'pricing', title: '价格里反映多少' },
  { key: 'regime_break', title: '什么会打破平衡' },
]

/** 分歧提示里 parties 的五问中文简称 */
export const QUESTION_SHORT_LABELS: Record<string, string> = {
  world_change: '世界变化',
  transmission: '传导',
  expectation: '预期',
  pricing: '定价',
  regime_break: '打破平衡',
}

const STATUS_LABELS: Record<string, string> = {
  confirmed: '已答',
  hypothesis: '假设',
  insufficient: '暂不可答',
  not_applicable: '不适用',
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return '未知'
  return STATUS_LABELS[status] ?? '未知'
}

/** 状态标签语义类（三色体系内克制：确认=蓝、假设=黄、暂不可答/不适用=灰） */
export function statusTone(status: string | null | undefined): 'confirmed' | 'hypothesis' | 'insufficient' | 'neutral' {
  if (status === 'confirmed') return 'confirmed'
  if (status === 'hypothesis') return 'hypothesis'
  if (status === 'insufficient') return 'insufficient'
  return 'neutral'
}

/* ===================== 缺口/missing 人话化（FB-2） ===================== */

/** 已知机器码 → 用户可读中文 */
const MACHINE_CODE_TRANSLATIONS: Record<string, string> = {
  official_release_proof_unavailable: '缺官方首发证明',
}

/**
 * 缺口说明里的内部行话 → 用户可读：
 * 后端把内部账本/投影实现写进了 missing 文案，直接上屏会让用户看不懂在说什么。
 */
const INTERNAL_PHRASE_TRANSLATIONS: ReadonlyArray<readonly [string, string]> = [
  ['本批不接入宏观预期台账（影子只做日链投影）', '暂未接入宏观预期数据源'],
  ['官方首发证据来源尚未接入，本批不投影预期证据', '官方首发证据来源尚未接入'],
]

/** 内部行话兜底词：命中即丢弃该分句，避免「影子/本批/台账/投影」上屏 */
const INTERNAL_JARGON_RE = /影子|本批|台账|投影/

/** 下划线机器码形态（a_b / a_b_c）；裸码不得直接展示给用户 */
const MACHINE_CODE_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/

const EXPECTATION_FALLBACK_DETAIL = '官方首发证据来源尚未接入'

export function isMachineCodeText(raw: string): boolean {
  return MACHINE_CODE_RE.test(raw.trim())
}

/** 中文缺口说明里的内部行话替换；未知行话分句丢弃 */
function translateInternalPhrases(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  let out = trimmed
  for (const [from, to] of INTERNAL_PHRASE_TRANSLATIONS) {
    if (out.includes(from)) out = out.split(from).join(to)
  }
  if (INTERNAL_JARGON_RE.test(out)) {
    const kept = out
      .split(/[，,；;]/)
      .map((clause) => clause.trim())
      .filter(Boolean)
      .filter((clause) => !INTERNAL_JARGON_RE.test(clause))
    out = kept.join('，')
  }
  return out.trim()
}

/** 单条缺口文本人话化：已知机器码翻译、未知机器码丢弃、内部行话中文化 */
function translateGapText(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  const translated = MACHINE_CODE_TRANSLATIONS[trimmed]
  if (translated) return translated
  if (isMachineCodeText(trimmed)) return ''
  return translateInternalPhrases(trimmed)
}

/** 过滤/翻译缺口列表：已知机器码转中文，未知机器码丢弃，保留中文说明 */
export function humanizeMissing(missing: string[] | null | undefined): string[] {
  const out: string[] = []
  for (const entry of missing ?? []) {
    const text = String(entry ?? '').trim()
    if (!text) continue
    const human = translateGapText(text)
    if (!human) continue
    if (!out.includes(human)) out.push(human)
  }
  return out
}

/**
 * Q3（expectation）「主动不答」说明文案（FB-2）。
 * 例：「主动不答 · 缺官方首发证明，暂不可答」/「主动不答 · 官方首发证据来源尚未接入，本批不投影预期证据，暂不可答」
 * 绝不能把机器码 official_release_proof_unavailable 裸露给用户。
 */
export function expectationHonestyText(item: FiveQuestionView): string {
  const raw = (item.missing ?? []).map((m) => String(m ?? '').trim()).filter(Boolean)
  const chineseTexts: string[] = []
  const translated: string[] = []
  for (const text of raw) {
    const zh = MACHINE_CODE_TRANSLATIONS[text]
    if (zh) {
      if (!translated.includes(zh)) translated.push(zh)
      continue
    }
    if (isMachineCodeText(text)) continue
    const human = translateInternalPhrases(text)
    if (human && !chineseTexts.includes(human)) chineseTexts.push(human)
  }
  let detail: string
  if (chineseTexts.length) detail = chineseTexts.join('；')
  else if (translated.length) detail = translated.join('，')
  else detail = EXPECTATION_FALLBACK_DETAIL
  return `主动不答 · ${detail}，暂不可答`
}

/** 通用缺口列表（Q3 insufficient 已由 expectationHonestyText 承接，不重复渲染） */
export function missingLines(item: FiveQuestionView): string[] {
  if (item.key === 'expectation' && item.status === 'insufficient') return []
  const raw = (item.missing ?? []).map((m) => String(m ?? '').trim()).filter(Boolean)
  if (!raw.length) return []
  const human = humanizeMissing(raw)
  return human.length ? human : ['暂缺可读依据说明']
}

/* ===================== Q2 传导深度（FB-3/FB-4） ===================== */

const DEPTH_LABELS: Record<string, string> = {
  flow: '已到资金层',
  mechanism: '仅机制',
  fact: '仅事实',
}

export function depthLabel(depth: string | null | undefined): string {
  if (!depth) return '未知'
  return DEPTH_LABELS[depth] ?? '未知'
}

/** 深度语义类（三档不同颜色；未知走中性） */
export function depthTone(depth: string | null | undefined): 'flow' | 'mechanism' | 'fact' | 'unknown' {
  if (depth === 'flow' || depth === 'mechanism' || depth === 'fact') return depth
  return 'unknown'
}

export function depthHint(depth: string | null | undefined): string {
  if (depth === 'fact') return '分析较浅：只陈述事实或单环线索'
  if (depth === 'mechanism') return '已连接传导机制，尚未落到资金层面'
  if (depth === 'flow') return '已传导到资金层面'
  return ''
}

/** 自评与校验不一致时的降级说明（FB-4） */
export function depthDowngradeNote(item: FiveQuestionView): string {
  const detail = item.transmission_depth
  if (!detail) return ''
  if (detail.self_assessed === true && detail.depth !== 'flow') {
    return '模型自评与关键词校验不一致，已按规则降级'
  }
  // 防御：数据契约不会出现「自评 false 却 flow」，真出现时按降级如实说明
  if (detail.self_assessed === false && detail.depth === 'flow') {
    return '模型未自评到资金层面，已按规则降级'
  }
  return ''
}

/**
 * Q2 链条节点：只取确定性 transmission_depth.chain。
 * 无 chain 时返回空数组（不把 claims 编造成箭头链；claims 仍按普通结论列表展示）。
 */
export function transmissionChain(item: FiveQuestionView): string[] {
  return (item.transmission_depth?.chain ?? [])
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
}

/* ===================== Q4 精确百分比拦截（FB-6） ===================== */

/**
 * 与后端 V19 同口径（2026-12-19 扩展关键词）：
 * 已计入/计入/包含/已含/已反映/反映了?/已定价/定价/price(?:d)?\s*in + 近距离百分比。
 * 只命中「定价表述 + 近距离百分比」，不误伤 bp / 纯事实百分比。
 */
const PRICING_PERCENT_RE =
  /(?:已计入|计入|包含|已含|已反映|反映了?|已定价|定价|price(?:d)?\s*in)[^。；;\n]{0,8}\d+(?:\.\d+)?\s*%/i

export const PRICING_BLOCKED_TEXT = '涉及精确占比的表述已被拦截'

export function containsPrecisePricingPercentage(text: unknown): boolean {
  if (typeof text !== 'string' || !text) return false
  return PRICING_PERCENT_RE.test(text)
}

export function sanitizePricingText(text: unknown): { text: string; blocked: boolean } {
  if (typeof text !== 'string') return { text: '', blocked: false }
  const trimmed = text.trim()
  if (!trimmed) return { text: '', blocked: false }
  if (containsPrecisePricingPercentage(trimmed)) {
    return { text: PRICING_BLOCKED_TEXT, blocked: true }
  }
  return { text: trimmed, blocked: false }
}

/* ===================== 容错归一化 ===================== */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function normalizeClaims(raw: unknown): FiveQuestionClaimView[] {
  if (!Array.isArray(raw)) return []
  const out: FiveQuestionClaimView[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const statement = asString(entry.statement)
    const claimId = asString(entry.claim_id)
    if (!statement && !claimId) continue
    out.push({ claim_id: claimId, statement, status: asString(entry.status) })
  }
  return out
}

function normalizeTransmissionDepth(raw: unknown): TransmissionDepthView | undefined {
  if (!isRecord(raw)) return undefined
  const depth = asString(raw.depth)
  const chain = asStringArray(raw.chain)
  if (!depth && !chain.length && raw.self_assessed === undefined) return undefined
  return {
    depth: depth || 'fact',
    self_assessed: raw.self_assessed === true,
    chain,
  }
}

function normalizePricing(raw: unknown): PricingThreeView | undefined {
  if (!isRecord(raw)) return undefined
  const hasAnyKey =
    raw.priced_in !== undefined || raw.not_priced_in !== undefined || raw.repricing_trigger !== undefined
  if (!hasAnyKey) return undefined
  return {
    priced_in: asString(raw.priced_in),
    not_priced_in: asString(raw.not_priced_in),
    repricing_trigger: asString(raw.repricing_trigger),
  }
}

function normalizeQuestion(key: FiveQuestionKey, title: string, raw: unknown): FiveQuestionView {
  if (!isRecord(raw)) {
    return {
      key,
      title,
      status: 'insufficient',
      claims: [],
      missing: ['数据缺失'],
      sources: [],
    }
  }
  const normalized: FiveQuestionView = {
    key,
    title,
    status: asString(raw.status) || 'insufficient',
    claims: normalizeClaims(raw.claims),
    missing: asStringArray(raw.missing),
    sources: asStringArray(raw.sources),
  }
  const depth = normalizeTransmissionDepth(raw.transmission_depth)
  if (depth) normalized.transmission_depth = depth
  const pricing = normalizePricing(raw.pricing)
  if (pricing) normalized.pricing = pricing
  return normalized
}

function normalizeConflicts(raw: unknown): FiveQuestionConflict[] {
  if (!Array.isArray(raw)) return []
  const out: FiveQuestionConflict[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    out.push({
      kind: asString(entry.kind) || undefined,
      parties: asStringArray(entry.parties),
      resolution: asString(entry.resolution),
      reason: asString(entry.reason),
    })
  }
  return out
}

function normalizeSources(raw: unknown): FiveQuestionSource[] {
  if (!Array.isArray(raw)) return []
  const out: FiveQuestionSource[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    out.push({
      evidence_id: asString(entry.evidence_id) || undefined,
      kind: asString(entry.kind) || undefined,
      provider: asString(entry.provider) || undefined,
      title: asString(entry.title) || undefined,
      url: typeof entry.url === 'string' ? entry.url : null,
      occurred_at: typeof entry.occurred_at === 'string' ? entry.occurred_at : null,
      published_at: typeof entry.published_at === 'string' ? entry.published_at : null,
      fetched_at: typeof entry.fetched_at === 'string' ? entry.fetched_at : null,
      admission: asString(entry.admission) || undefined,
      quality: asString(entry.quality) || undefined,
    })
  }
  return out
}

function normalizeInvalidIf(raw: unknown): RefutationInvalidIf | null {
  if (!isRecord(raw)) return null
  const condition = asString(raw.condition)
  const window = asString(raw.window)
  const verifyAt = asString(raw.verify_at)
  if (!condition && !window && !verifyAt) return null
  return { condition, window, verify_at: verifyAt }
}

function normalizeClaimRefutations(raw: unknown): ClaimRefutationView[] {
  if (!Array.isArray(raw)) return []
  const out: ClaimRefutationView[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const claimId = asString(entry.claim_id)
    if (!claimId) continue
    out.push({
      claim_id: claimId,
      verdict: asString(entry.verdict) || 'unknown',
      reason: asString(entry.reason),
      evidence_ids: asStringArray(entry.evidence_ids),
      alternative: asString(entry.alternative) || null,
      invalid_if: normalizeInvalidIf(entry.invalid_if),
    })
  }
  return out
}

function normalizeCoverage(raw: unknown): RefutationCoverage | null {
  if (!isRecord(raw)) return null
  const excluded: Record<string, number> = {}
  if (isRecord(raw.excluded)) {
    for (const [key, value] of Object.entries(raw.excluded)) {
      if (typeof value === 'number' && Number.isFinite(value)) excluded[key] = value
    }
  }
  return {
    total: typeof raw.total === 'number' ? raw.total : 0,
    admitted: typeof raw.admitted === 'number' ? raw.admitted : 0,
    excluded,
    start: typeof raw.start === 'string' ? raw.start : null,
    end: typeof raw.end === 'string' ? raw.end : null,
    cutoff: typeof raw.cutoff === 'string' ? raw.cutoff : null,
  }
}

function normalizeRefutation(raw: unknown): RefutationResultView | null {
  if (!isRecord(raw)) return null
  return {
    overall_verdict: asString(raw.overall_verdict) || 'inconclusive',
    overall_reason: asString(raw.overall_reason),
    evidence_ids: asStringArray(raw.evidence_ids),
    claim_refutations: normalizeClaimRefutations(raw.claim_refutations),
    coverage: normalizeCoverage(raw.coverage),
  }
}

function normalizeCrossPeriod(raw: Record<string, unknown>): CrossPeriodView {
  return {
    label: asString(raw.label) || 'unclear',
    window: typeof raw.window === 'number' ? raw.window : 0,
    dates: asStringArray(raw.dates),
    missing_dates: asStringArray(raw.missing_dates),
    reason: asString(raw.reason),
  }
}

function normalizeStopCheck(raw: Record<string, unknown>): StopCheckView {
  return {
    passed: raw.passed === true,
    checked: typeof raw.checked === 'number' ? raw.checked : 0,
    failures: asStringArray(raw.failures),
    downgrade_hint: asString(raw.downgrade_hint),
  }
}

/** 容错解析加性 attribution 字段：缺失/非对象→undefined；只接受 string/null */
function normalizeAttribution(raw: unknown): FiveQuestionsAttribution | undefined {
  if (!isRecord(raw)) return undefined
  const out: FiveQuestionsAttribution = {}
  const status = asString(raw.status).trim()
  if (status) out.status = status
  const confidence = asString(raw.confidence).trim()
  if (confidence) out.confidence = confidence
  if (typeof raw.primary_chain_id === 'string') {
    const value = raw.primary_chain_id.trim()
    out.primary_chain_id = value || null
  } else if (raw.primary_chain_id === null) {
    out.primary_chain_id = null
  }
  if (typeof raw.alternative_chain_id === 'string') {
    const value = raw.alternative_chain_id.trim()
    out.alternative_chain_id = value || null
  } else if (raw.alternative_chain_id === null) {
    out.alternative_chain_id = null
  }
  const primaryVerdict = asString(raw.primary_verdict).trim()
  if (primaryVerdict) out.primary_verdict = primaryVerdict
  const hasAnyField =
    out.status !== undefined ||
    out.confidence !== undefined ||
    typeof out.primary_chain_id === 'string' ||
    typeof out.alternative_chain_id === 'string' ||
    out.primary_verdict !== undefined
  return hasAnyField ? out : undefined
}

/**
 * 容错解析 content.five_questions：
 * - 非对象 → null（页面显示「该日研判暂无五问数据」）；
 * - 字段缺失给空数组/空串，不抛；
 * - 五问始终按固定顺序输出 5 项（服务端缺失的 key 补占位 insufficient + missing:["数据缺失"]）。
 */
export function normalizeFiveQuestions(raw: unknown): FiveQuestionsPayload | null {
  if (!isRecord(raw)) return null
  const byKey = new Map<string, Record<string, unknown>>()
  if (Array.isArray(raw.questions_view)) {
    for (const entry of raw.questions_view) {
      if (!isRecord(entry)) continue
      const key = asString(entry.key)
      if (!key) continue
      byKey.set(key, entry)
    }
  }
  const questions = QUESTION_TITLES.map(({ key, title }) => normalizeQuestion(key, title, byKey.get(key)))
  const claims = Array.isArray(raw.claims)
    ? raw.claims.filter((entry): entry is Record<string, unknown> => isRecord(entry))
    : []
  let evidenceLedger: FiveQuestionsPayload['evidence_ledger'] = null
  if (isRecord(raw.evidence_ledger)) {
    evidenceLedger = {
      entries: typeof raw.evidence_ledger.entries === 'number' ? raw.evidence_ledger.entries : 0,
      source_ids: asStringArray(raw.evidence_ledger.source_ids),
    }
  }
  let shadowAudit: ShadowAuditView | null = null
  if (isRecord(raw.shadow_audit)) shadowAudit = raw.shadow_audit as ShadowAuditView
  const attribution = normalizeAttribution(raw.attribution)

  return {
    schema_version: asString(raw.schema_version),
    date: asString(raw.date),
    judgment_id: asString(raw.judgment_id),
    parent_judgment_ids: asStringArray(raw.parent_judgment_ids),
    judgment: isRecord(raw.judgment) ? raw.judgment : {},
    ...(attribution ? { attribution } : {}),
    claims,
    questions_view: questions,
    conflicts: normalizeConflicts(raw.conflicts),
    refutation: normalizeRefutation(raw.refutation),
    refutation_note: asString(raw.refutation_note),
    sources: normalizeSources(raw.sources),
    evidence_ledger: evidenceLedger,
    cross_period: isRecord(raw.cross_period) ? normalizeCrossPeriod(raw.cross_period) : null,
    stop_check: isRecord(raw.stop_check) ? normalizeStopCheck(raw.stop_check) : null,
    notification: asString(raw.notification),
    shadow_audit: shadowAudit,
  }
}

/* ===================== 来源与血缘（FB-7） ===================== */

export function sourcesForItem(
  item: FiveQuestionView,
  payload: FiveQuestionsPayload | null | undefined,
): FiveQuestionSource[] {
  const ids = item.sources ?? []
  if (!ids.length) return []
  const all = payload?.sources ?? []
  const out: FiveQuestionSource[] = []
  for (const id of ids) {
    const found = all.find((source) => source.evidence_id === id)
    if (found) out.push(found)
  }
  return out
}

export function parentJudgmentText(payload: FiveQuestionsPayload | null | undefined): string {
  const ids = (payload?.parent_judgment_ids ?? [])
    .filter((id): id is string => typeof id === 'string')
    .map((id) => id.trim())
    .filter(Boolean)
  if (!ids.length) return ''
  return `上游研判：${ids.join('、')}`
}

/** 检索工具/数据源 provider 机器码 → 用户可读中文 */
const PROVIDER_LABELS: Record<string, string> = {
  tavily_domestic_policy: '境内政策检索',
  tavily_finance_search: '财经检索',
  anysearch: '公开检索',
  jin10: '金十',
}

/** provider 可读化：已知映射中文，tushare:xxx 转可读，未知去掉下划线机器码 */
export function humanizeProvider(provider: string | null | undefined): string {
  if (typeof provider !== 'string') return ''
  const raw = provider.trim()
  if (!raw) return ''
  const lower = raw.toLowerCase()
  if (PROVIDER_LABELS[lower]) return PROVIDER_LABELS[lower]
  if (lower === 'tushare') return 'Tushare'
  if (lower.startsWith('tushare:')) {
    const rest = raw.slice(raw.indexOf(':') + 1).trim().replace(/_/g, ' ')
    return rest ? `Tushare ${rest}` : 'Tushare'
  }
  if (lower.startsWith('tavily_') || lower.startsWith('tavily:')) return '公开检索'
  // 未知 provider 保留可读信息，但不裸露下划线机器码
  return raw.replace(/_/g, ' ').trim()
}

const SOURCE_ADMISSION_LABELS: Record<string, string> = {
  ok: '已通过',
  partial: '部分通过',
  failed: '未通过',
}

/** 来源准入状态中文化；未知值不展示（避免裸出英文） */
export function sourceAdmissionLabel(admission: string | null | undefined): string {
  if (!admission) return ''
  return SOURCE_ADMISSION_LABELS[admission.trim().toLowerCase()] ?? ''
}

const NOTIFICATION_CONFIDENCE_LABELS: Record<string, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

/** 通知文本可读化：置信度档位中文化 + 括号内检索工具码中文化/去机器码 */
export function humanizeNotification(text: string | null | undefined): string {
  if (typeof text !== 'string' || !text.trim()) return ''
  let out = text
  // 置信度：medium / 置信度 medium → 置信度：中
  out = out.replace(/置信度\s*[:：]?\s*(high|medium|low)\b/gi, (_match, level: string) => {
    const label = NOTIFICATION_CONFIDENCE_LABELS[level.toLowerCase()] ?? level
    return `置信度：${label}`
  })
  // 括号内检索工具码：已知映射成中文，未知下划线机器码整段移除（不破坏其他文字）
  out = out.replace(/[（(]\s*([a-z][a-z0-9_]*(?::[a-z0-9_]+)?)\s*[）)]/gi, (match, token: string) => {
    const key = token.toLowerCase()
    if (PROVIDER_LABELS[key]) return `（${PROVIDER_LABELS[key]}）`
    if (key.includes('_')) return ''
    return match
  })
  // 括号外残留的检索工具码
  out = out.replace(/\b(tavily_[a-z0-9_]+|anysearch|jin10)\b/gi, (match) => {
    const key = match.toLowerCase()
    return PROVIDER_LABELS[key] ?? (key.startsWith('tavily') ? '公开检索' : match)
  })
  return out
}

const CANDIDATE_CATEGORY_LABELS: Record<string, string> = {
  industry_technology_supply: '产业与技术供给',
  market_positioning_liquidity: '市场定位与资金面',
  domestic_macro_policy: '国内宏观与政策',
  global_risk_liquidity: '全球风险与流动性',
}

const CONCLUSION_WORD_LABELS: Record<string, string> = {
  upheld: '成立',
  inconclusive: '无法判断',
  overturned: '被推翻',
  weakened: '被削弱',
}

/** 跨期观察 reason 里 driver_type 英文枚举 → 中文（_TRACE_CATEGORY_TO_DRIVER 口径） */
const DRIVER_TYPE_LABELS: Record<string, string> = {
  policy_macro: '政策/宏观',
  trend_fundamental: '产业趋势/基本面',
  sector_rotation: '资金主线/风格轮动',
  transient_market: '市场短期波动/情绪',
}

/**
 * 冲突/反证/跨期自由文本里的机器词中文化：
 * - 候选类别 id → 中文；
 * - driver_type（transient_market/sector_rotation/...）→ 中文；
 * - 结论词 upheld/inconclusive/overturned/weakened → 成立/无法判断/被推翻/被削弱（大小写不敏感、按词边界，兼容中文紧邻）。
 */
export function humanizeMachineText(text: string | null | undefined): string {
  if (typeof text !== 'string' || !text) return ''
  let out = text
  for (const [code, label] of Object.entries(CANDIDATE_CATEGORY_LABELS)) {
    if (out.includes(code)) out = out.split(code).join(label)
  }
  for (const [code, label] of Object.entries(DRIVER_TYPE_LABELS)) {
    if (out.includes(code)) out = out.split(code).join(label)
  }
  out = out.replace(/\b(upheld|inconclusive|overturned|weakened)\b/gi, (match) => {
    return CONCLUSION_WORD_LABELS[match.toLowerCase()] ?? match
  })
  return out
}

export function sourceTitle(source: FiveQuestionSource | null | undefined): string {
  if (!source) return '来源'
  return (
    (source.title ?? '').trim() ||
    humanizeProvider(source.provider) ||
    (source.evidence_id ?? '').trim() ||
    '来源'
  )
}

const SOURCE_KIND_LABELS: Record<string, string> = {
  news: '新闻',
  structured: '结构化数据',
  announcement: '公告',
}

export function sourceKindLabel(kind: string | null | undefined): string {
  if (!kind) return ''
  return SOURCE_KIND_LABELS[kind] ?? kind
}

const SOURCE_QUALITY_LABELS: Record<string, string> = {
  high: '质量高',
  medium: '质量中',
  low: '质量低',
}

export function sourceQualityLabel(quality: string | null | undefined): string {
  if (!quality) return ''
  return SOURCE_QUALITY_LABELS[quality] ?? quality
}

/** 来源详情行（反证证据展开用）：标题 / provider · kind · quality / 发布 / 发生 */
export function sourceDetailLines(
  source: FiveQuestionSource | null | undefined,
  fallbackId = '',
): string[] {
  if (!source) return [`来源 ${fallbackId || '未知'}：详情暂缺`]
  const lines: string[] = [`标题：${sourceTitle(source)}`]
  const meta: string[] = []
  const providerLabel = humanizeProvider(source.provider)
  if (providerLabel) meta.push(`来源 ${providerLabel}`)
  const kindLabel = sourceKindLabel(source.kind)
  if (kindLabel) meta.push(kindLabel)
  const qualityLabel = sourceQualityLabel(source.quality)
  if (qualityLabel) meta.push(qualityLabel)
  const admissionLabel = sourceAdmissionLabel(source.admission)
  if (admissionLabel) meta.push(`准入 ${admissionLabel}`)
  if (meta.length) lines.push(meta.join(' · '))
  const published = formatShanghaiDateTime(source.published_at ?? undefined)
  if (published) lines.push(`发布 ${published}`)
  const occurred = formatShanghaiDateTime(source.occurred_at ?? undefined)
  if (occurred) lines.push(`发生 ${occurred}`)
  return lines
}

/** 单行来源摘要（页面来源总览用） */
export function sourceDetailText(source: FiveQuestionSource | null | undefined): string {
  return sourceDetailLines(source).join(' · ')
}

/* ===================== 分歧（FB-8） ===================== */

export function conflictPartiesText(parties: string[] | null | undefined): string {
  return (parties ?? [])
    .map((party) => QUESTION_SHORT_LABELS[party] ?? String(party))
    .filter(Boolean)
    .join(' vs ')
}

export function conflictText(conflict: FiveQuestionConflict): string {
  const parts: string[] = []
  const parties = conflictPartiesText(conflict.parties)
  if (parties) parts.push(parties)
  const reason = humanizeMachineText(conflict.reason ?? '').trim()
  if (reason) parts.push(reason)
  const resolution = humanizeMachineText(conflict.resolution ?? '').trim()
  if (resolution) parts.push(`处理：${resolution}`)
  return parts.join('；')
}

/* ===================== 展示层去重 ===================== */

const PRICING_DUP_PREFIX = '价格已含：'

function isDuplicatePricingClaim(statement: string): boolean {
  const text = statement.trim()
  return (
    text.startsWith(PRICING_DUP_PREFIX) &&
    text.includes('尚未计入：') &&
    text.includes('重定价触发：')
  )
}

function normalizeChainText(text: string): string {
  return text.replace(/\s+/g, '')
}

/**
 * 展示层过滤与上方结构化区块重复的 claim（不改顶层 questions_view 原始数据）：
 * - Q4：三小块已渲染时，隐藏「价格已含：…尚未计入：…重定价触发：…」合并模板 claim；
 * - Q2：链条节点已渲染时，隐藏与 chain.join('→') 相同或包含该拼接串的 claim。
 */
export function displayClaims(item: FiveQuestionView): FiveQuestionClaimView[] {
  const claims = item.claims ?? []
  if (item.key === 'pricing' && item.pricing) {
    return claims.filter((claim) => !isDuplicatePricingClaim(claim.statement ?? ''))
  }
  if (item.key === 'transmission') {
    const chain = transmissionChain(item)
    if (chain.length) {
      const chainText = normalizeChainText(chain.join('→'))
      return claims.filter((claim) => {
        const statement = normalizeChainText(claim.statement ?? '')
        if (!statement) return true
        // 真实 payload 的 claim 可能是与 chain 措辞不完全一致的箭头拼接投影文本：
        // 只要本身含箭头（→ 或 ->）就视为链条重复，不在链条下方再重复整段长文
        if (statement.includes('→') || statement.includes('->')) return false
        return statement !== chainText && !statement.includes(chainText)
      })
    }
  }
  return claims
}

/* ===================== 反对意见（任务 6） ===================== */

const REFUTATION_VERDICT_LABELS: Record<string, string> = {
  overturned: '被推翻',
  weakened: '被削弱',
  upheld: '成立',
  inconclusive: '无法判断',
}

export function refutationVerdictLabel(verdict: string | null | undefined): string {
  if (!verdict) return '无法判断'
  return REFUTATION_VERDICT_LABELS[verdict] ?? '无法判断'
}

/** 整体结论语义类：被推翻=红 / 被削弱=黄 / 成立=中性蓝（克制、非绿勾）/ 无法判断=灰 */
export function refutationVerdictTone(
  verdict: string | null | undefined,
): 'overturned' | 'weakened' | 'upheld' | 'inconclusive' {
  if (verdict === 'overturned' || verdict === 'weakened' || verdict === 'upheld' || verdict === 'inconclusive') {
    return verdict
  }
  return 'inconclusive'
}

const CLAIM_VERDICT_LABELS: Record<string, string> = {
  overturned: '被推翻',
  weakened: '被削弱',
  unknown: '无法判断',
}

export function claimRefutationLabel(verdict: string | null | undefined): string {
  if (!verdict) return '无法判断'
  return CLAIM_VERDICT_LABELS[verdict] ?? '无法判断'
}

export function claimRefutationTone(
  verdict: string | null | undefined,
): 'overturned' | 'weakened' | 'inconclusive' {
  if (verdict === 'overturned') return 'overturned'
  if (verdict === 'weakened') return 'weakened'
  return 'inconclusive'
}

/** 排除原因：已知 key 转中文，未知保留原 key（避免丢信息） */
const EXCLUDED_REASON_LABELS: Record<string, string> = {
  published_at_precision_unverified: '发布时间未核实',
  unverified: '未验证',
  // 独立反证 engine.py 实际写入的键（不能裸露成「排除 2 条time」）
  time: '时间不符',
  time_mismatch: '时间不符',
  outside_window: '时间不符',
  not_eligible: '不符合条件',
}

function excludedReasonText(excluded: Record<string, number> | null | undefined): string {
  if (!excluded) return ''
  const labels: string[] = []
  for (const [key, count] of Object.entries(excluded)) {
    if (!count || count <= 0) continue
    const label = EXCLUDED_REASON_LABELS[key] ?? key
    if (!labels.includes(label)) labels.push(label)
  }
  return labels.join('/')
}

/** 覆盖范围转人话（必显）：仅基于自有证据、排除项、未含搜索结果 */
export function coverageText(coverage: RefutationCoverage | null | undefined): string {
  if (!coverage) return '未提供覆盖范围'
  const total = coverage.total ?? 0
  const admitted = coverage.admitted ?? 0
  const excludedCount = Object.values(coverage.excluded ?? {}).reduce(
    (sum, count) => sum + (typeof count === 'number' && count > 0 ? count : 0),
    0,
  )
  if (excludedCount > 0) {
    const reason = excludedReasonText(coverage.excluded) || '不符合条件'
    return `仅基于 ${admitted} 条自有证据（共 ${total} 条，排除 ${excludedCount} 条${reason}），未含搜索结果`
  }
  return `仅基于 ${admitted} 条自有证据（共 ${total} 条），未含搜索结果`
}

/** 覆盖时间窗（上海时区人话） */
export function coverageWindowText(coverage: RefutationCoverage | null | undefined): string {
  if (!coverage) return ''
  const parts: string[] = []
  const start = formatShanghaiDateTime(coverage.start ?? undefined)
  const end = formatShanghaiDateTime(coverage.end ?? undefined)
  const cutoff = formatShanghaiDateTime(coverage.cutoff ?? undefined)
  if (start && end) parts.push(`采集区间 ${start} 至 ${end}`)
  else if (start) parts.push(`采集自 ${start}`)
  if (cutoff) parts.push(`快照截止 ${cutoff}`)
  return parts.join(' · ')
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 验证日展示：纯日期原样保留，ISO 时间转上海时间（不裸露 T..+08:00） */
function formatVerifyAt(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (DATE_ONLY_RE.test(trimmed)) return trimmed
  const formatted = formatShanghaiDateTime(trimmed)
  return formatted || trimmed
}

export function invalidIfText(invalidIf: RefutationInvalidIf | null | undefined): string {
  if (!invalidIf) return ''
  const parts: string[] = []
  if (invalidIf.condition) parts.push(`条件：${invalidIf.condition}`)
  if (invalidIf.window) parts.push(`观察窗口：${invalidIf.window}`)
  const verifyAt = formatVerifyAt(invalidIf.verify_at ?? '')
  if (verifyAt) parts.push(`验证日：${verifyAt}`)
  return parts.join('；')
}

/* ===================== 跨期观察 ===================== */

const CROSS_PERIOD_LABELS: Record<string, string> = {
  trend: '持续趋势',
  temporary: '暂时扰动',
  unclear: '暂不明朗',
}

export function crossPeriodLabel(label: string | null | undefined): string {
  if (!label) return '暂不明朗'
  return CROSS_PERIOD_LABELS[label] ?? label
}

export function crossPeriodText(cross: CrossPeriodView | null | undefined): string {
  if (!cross) return ''
  const parts: string[] = [crossPeriodLabel(cross.label)]
  if (cross.reason) parts.push(humanizeMachineText(cross.reason))
  else if (cross.window) parts.push(`近 ${cross.window} 个交易日`)
  if (cross.missing_dates?.length) parts.push(`缺失 ${cross.missing_dates.join('、')}`)
  return parts.join(' · ')
}

/* ===================== 研判结论（报告权威结论块） ===================== */

export interface ConclusionSummary {
  /** 页面是否渲染结论块（旧 payload 无 attribution 且 judgment 无结论字段时为 false） */
  visible: boolean
  /** 结论正文：judgment.thesis，空则回退 attribution.primary_verdict */
  thesis: string
  status: string
  statusLabel: string
  statusTone: 'confirmed' | 'hypothesis' | 'insufficient' | 'neutral'
  /** 主因行（已知四类中文化；未知 id 去下划线） */
  primaryLine: string
  confidenceLabel: string
  verifyAtLabel: string
  hypothesisNote: string
}

const CONCLUSION_STATUS_LABELS: Record<string, string> = {
  confirmed: '已确认',
  hypothesis: '假设（待确认）',
  insufficient: '证据不足',
  not_applicable: '不适用',
}

const CONCLUSION_STATUS_TONES: Record<
  string,
  'confirmed' | 'hypothesis' | 'insufficient' | 'neutral'
> = {
  confirmed: 'confirmed',
  hypothesis: 'hypothesis',
  insufficient: 'insufficient',
  not_applicable: 'neutral',
}

const CONCLUSION_CONFIDENCE_LABELS: Record<string, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

/** 候选主因 id → 中文；未知 id 去掉下划线保留可读 */
function categoryLabel(id: string | null | undefined): string {
  const raw = (id ?? '').trim()
  if (!raw) return ''
  const label = CANDIDATE_CATEGORY_LABELS[raw]
  if (label) return label
  return raw.replace(/_/g, ' ').trim()
}

function confidenceLabelOf(value: unknown): string {
  const key = asString(value).trim().toLowerCase()
  if (!key) return ''
  return CONCLUSION_CONFIDENCE_LABELS[key] ?? ''
}

/** 验证日只展示 YYYY-MM-DD：纯日期原样，ISO 时间转上海日期，不裸露 T/Z */
function formatVerifyDateLabel(value: unknown): string {
  const raw = asString(value).trim()
  if (!raw) return ''
  if (DATE_ONLY_RE.test(raw)) return raw
  const formatted = formatShanghaiDateTime(raw)
  if (!formatted) return ''
  const datePart = formatted.slice(0, 10)
  return DATE_ONLY_RE.test(datePart) ? datePart : ''
}

/**
 * 报告权威结论摘要：把 judgment/attribution 里的状态、主因、置信度、验证日、
 * 结论正文收敛成页面顶部「研判结论」块可直接渲染的字段；旧报告缺失时 visible=false。
 */
export function conclusionSummary(
  payload: FiveQuestionsPayload | null | undefined,
): ConclusionSummary {
  const attribution = payload?.attribution
  const judgment = isRecord(payload?.judgment) ? payload.judgment : {}
  const judgmentStatus = asString(judgment.attribution_status).trim()
  const rawStatus = (attribution?.status ?? judgmentStatus).trim().toLowerCase()
  const statusLabel = CONCLUSION_STATUS_LABELS[rawStatus] ?? '未知'
  const statusTone = CONCLUSION_STATUS_TONES[rawStatus] ?? 'neutral'

  const thesisRaw =
    asString(judgment.thesis).trim() || (attribution?.primary_verdict ?? '').trim()
  const thesis = humanizeMachineText(thesisRaw).trim()

  const primaryChainId = (attribution?.primary_chain_id ?? '').trim()
  const alternativeChainId = (attribution?.alternative_chain_id ?? '').trim()
  let primaryLine: string
  if (rawStatus === 'not_applicable') {
    primaryLine = '未检测到显著市场现象'
  } else if (primaryChainId) {
    primaryLine = `主因：${categoryLabel(primaryChainId)}`
  } else if (alternativeChainId) {
    primaryLine = `备选主因：${categoryLabel(alternativeChainId)}（主因待确认）`
  } else {
    primaryLine = '主因：未确认'
  }

  const marketMove = isRecord(judgment.market_move) ? judgment.market_move : null
  const confidenceLabel =
    confidenceLabelOf(attribution?.confidence) || confidenceLabelOf(marketMove?.confidence)

  const verifyAt = asString(judgment.verify_at).trim()
  const verifyAtLabel = formatVerifyDateLabel(verifyAt)

  const hasJudgmentSignal =
    asString(judgment.thesis).trim() !== '' ||
    judgmentStatus !== '' ||
    verifyAt !== '' ||
    confidenceLabelOf(marketMove?.confidence) !== ''
  const visible = Boolean(attribution) || hasJudgmentSignal
  const hypothesisNote = rawStatus === 'hypothesis' ? '当前为假设级结论，尚待验证' : ''

  return {
    visible,
    thesis,
    status: rawStatus,
    statusLabel,
    statusTone,
    primaryLine,
    confidenceLabel,
    verifyAtLabel,
    hypothesisNote,
  }
}
