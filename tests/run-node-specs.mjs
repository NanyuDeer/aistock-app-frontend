#!/usr/bin/env node
/**
 * `node:test` 采集器（收窄 `test:node` 的信号）。
 *
 * 背景：原先的 `node --test` 通配（src 下全部 spec）会把 `vitest.config.ts` 显式
 * 白名单里的 vitest 风格 spec 一并采集，而它们 `import ... from 'vitest'`，在 node:test
 * 下必然以 `Vitest cannot be imported in a CommonJS module using require()` 失败，
 * 制造大量同因假失败噪声（先例见 src/modules/fear-greed/utils/fgAdvice.spec.ts）。
 * Node v24.15.0 的 `--test` 不支持否定 glob（实测加 `!pattern` 无效），
 * 因此这里按 vitest 白名单反向排除，只跑真正的 node:test 风格 spec。
 *
 * 采集规则：src 下全部 *.spec.ts − `vitest.config.ts` 的 `test.include` 中 `src/` 条目。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(REPO, 'src')
const VITEST_CONFIG = join(REPO, 'vitest.config.ts')
/** 采集器跑通后的干净基线（tests/pass/fail）；与实测一致 = 无回归，不一致 = 基线漂移（exit 2）。
 *  2026-09-16：ConditionalForecastBlock 单档守卫 + activeHorizon watchEffect 已实现，既有 2 条失败转绿，残余失败清零。
 *  2026-09-16：结论模式落地新增 6 条（conditionalForecast.spec.ts 5 条 + CFB spec __seg 容器断言 1 条）。
 *  2026-09-16：无 met 数据降级全量渲染新增 3 条（conditionalForecast.spec.ts 的 resolveDisplayMode 三态）。
 *  2026-09-16：condition_met 两段判定（条件点亮中间态不再误标「已验证」）新增 2 条
 *    （predictionHistory.spec.ts 的 conditionStage 中间态/到期后）。
 *  2026-09-18：节奏大师事件可见性修复（PR #134）新增 4 条（rhythmBand.spec.ts + 节奏卡/日历 spec 扩充）。
 *  2026-09-21：节奏大师「事件提前展示 + 按生成时间自动选中时点」新增 4 条
 *    （rhythmInsight.spec.ts 时间显示 2 条 + index.spec.ts 时点判定/接线 2 条）。
 *  2026-09-22：Task 14 事件区分层折叠 + overflow 适配新增 3 条
 *    （RhythmCard.spec.ts 折叠 2 条 + RhythmCalendarPanel.spec.ts overflow「另有 N 条」1 条）。
 * 2026-09-23：v3 极简展示新增 6 条（rhythmEventWindow.spec.ts 未来 3 事件分组）。
 * 2026-09-23：v3 极简 RhythmCard 事件区收敛 + 色彩三色 + 空态占位（-2 旧断言 +5 新断言）。
 * 2026-09-23：时间行拆主/次（rhythmInsight time + timeNote）改 1 增 1。
 * 2026-09-23：v3 极简页面改造（-2 时点判定旧断言 +4 pickVersion/提示行/pageTitle 新断言）。
 *  2026-09-26：首页时段洞见横条新增 getTradingTimeSlot 边界用例 1 条（tradingTime.spec.ts）。
 *  2026-09-26：首页四宫格改名精确断言 + 时段横条接线用例新增 1 条（MorningContent.spec.ts）。
 *  2026-10-06：Task 6「二级页首屏快评」新增 3 条 spec（stockInfo.spec.ts：命中信封 / 命中裸对象 / 无数据）。
 *    ⚠ 已知残余失败：2 条为既有（MorningContent「时段洞见横条」顺序断言、
 *    rhythm pickVersion 签名断言），1 条随 `16d3658`（feat(favorites,home) 组件重构）一并提交
 *    （RhythmCard「仓位文案」断言，需单独定位修复）。
 *    本常量按**仓库提交态**取值；若工作区另有在途未提交改动引入新失败，哨兵会如实报
 *    基线漂移（exit 2）——**不得通过改本常量掩盖**。
 *  2026-10-06：预判验证口径重构终评修复新增 1 条
 *    （predictionHistory.spec.ts 的 computeStats 对齐 4.0 口径：旧版本/approximate 剔除 + long 单列）。
 *  2026-10-06：首页时段洞见横条下线（`TimeSlotInsightBar` 从 `MorningContent.vue` 移除，时段与
 *    navigate 分发由 `DynamicInsightCard` 承接），`MorningContent.spec.ts` 对应断言由「接入横条 + 顺序」
 *    改为「横条已下线 + 洞见卡承接」，该条转绿 → 已知残余失败 3 → 2
 *    （剩余：rhythm `pickVersion` 签名断言、RhythmCard「仓位文案」断言）。
 *  2026-10-07：datetime.spec.ts 新增 shanghaiDateKeyDaysAgo 三组固定时钟用例（+3 条，跨年/跨月/固定 UTC+8）。
 *    → 采集总数 281 → 284；已知残余失败仍为 2（rhythm `pickVersion` 签名断言、RhythmCard「仓位文案」断言）。
 *  2026-10-08（接入 CI 门禁时清零）：上面记录的 2 条残余失败已逐条定位修复——
 *    ① `pickVersion` 签名断言（src/modules/rhythm/pages/index.spec.ts）：断言用跨行正则提取多行签名，
 *       而本机 core.autocrlf=true 使工作区为 CRLF、git 内为 LF（无 .gitattributes），`\(\n` 漏匹配
 *       → 该 spec 读源码后先归一化换行（CI 为 LF，此前属“仅 Windows 误报”的口径分裂）；
 *    ② 「节奏卡改近几日摘要」断言（src/modules/home/components/MorningContent.spec.ts）：提交 16d36581
 *       首页重构把内联 `band: formatBandText(...)` 改为局部常量 `const band = ...`（并新增 hint 消费），
 *       断言已同步到新形状。
 *    → 实测 284/284/0，已知残余失败清零；本常量随之为全绿基线。
 *  2026-10-08（CI 首跑红→绿）：CI（ubuntu-latest）上报「期望 284/284/0、实际 ?/?/?」——**非回归**，
 *    而是 node:test 的**默认报告器随环境变化**：stdout 非 TTY 时回落 TAP（输出 `# tests N`），
 *    而下面的 metric() 按 spec 报告器的 `ℹ tests N` 解析 → 三个指标全取不到 → 误判漂移并 exit 2。
 *    已用 `--test-reporter=spec` 显式锁定报告器（见下方 spawnSync），本地与 CI 输出一致。
 *  2026-11-03：PR #151「中性沿用标注」在 rhythmInsight.spec.ts 新增 2 条 node:test 用例（沿用/硬判）；
 *    → 采集总数 284 → 286，实测 286/286/0，已知残余失败仍为 0。
 *  2026-11-04：节奏职责重定义 T3（前端 level → position_index 切换）——
 *    rhythmColors.spec 改写为仓位语义（vitest，不计入本基线）、RhythmCalendarPanel.spec / RhythmCard.spec /
 *    rhythmInsight.spec / MorningContent.spec 同步改断言，fgRhythmSummary.spec（vitest）增补 index=0 回归；
 *    → 采集总数 286 → 293，实测 293/293/0，已知残余失败 0。
 *  2026-11-06：洞见卡溯源改取 causality_text + 新增变更/复盘行（rhythmInsight.spec.ts 新增 10 条）；
 *    → 采集总数 293 → 303，实测 303/303/0，已知残余失败 0。
 *  2026-11-06（同日补）：节奏页显式 theme / line-placement + RHYTHM_DELTA_UI 影子开关守卫
 *    （index.spec.ts 新增 2 条）→ 采集总数 303 → 305，实测 305/305/0。
 *  2026-11-22：简报页统一 briefing.v1 信封，index.spec.ts 由 9 条精简为 7 条（-2）；
 *    同时 getBriefing 空态归一化（{code:0,data:null} 不再被当成有效信封，恢复向最近交易日回退）
 *    在 agent.spec.ts 新增 1 条（+1）→ 工作区采集总数 305 → 304，实测 304/304/0。
 *  2026-11-24：展示层统一 briefing.v1 信封，删除旧解析层 4 组 spec（briefingAdapter/briefingReport/
 *    middayReport/reportCard，-18），新增 briefingCard.spec.ts（+7）→ 采集总数 304 → 293，实测 293/293/0。
 *  2026-11-25（合并远程）：热门股完整窗口与 source_details 透传回归新增 1 项，
 *    工作区采集总数 293 → 294，实测 294/294/0。
 *  2026-12-04（合并 #173 后校准）：briefing.v1 信封等提交带来的 node:test 新增未同步常量，
 *    采集总数 294 → 300，实测 300/300/0（vitest 风格 spec 仍排除）。
 *  2026-12-17：经济日历 FE-4 在 RhythmCard.spec.ts 新增 1 条 node:test（破局条件展示事件日期），
 *    采集总数 300 → 301，实测 301/301/0。
 *  修改此常量须同时更新本注释说明的"已知残余失败"状态；若 README/项目记忆记录了该基线，需一并同步。 */
// 2026-12-17：经济日历 FE-4 新增 1 条 → 301；任务5 #176 新增 2 条映射测试 → 303；
// 2026-12-19：合并 #178 独立反证详情新增 1 条 node 测试 → 304，实测 304/304/0。
const EXPECTED_BASELINE = '304/304/0'

/** 递归枚举目录下全部 *.spec.ts（绝对路径） */
function walkSpecs(dir) {
  const found = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...walkSpecs(full))
    else if (entry.endsWith('.spec.ts')) found.push(full)
  }
  return found
}

/** 解析 `vitest.config.ts` 的 `test.include`，返回其中以 `src/` 开头的 spec 条目（仓库相对路径） */
function readVitestIncludeSrcEntries() {
  const source = readFileSync(VITEST_CONFIG, 'utf8')
  const start = source.indexOf('include:')
  if (start < 0) throw new Error('vitest.config.ts 未找到 test.include')
  const open = source.indexOf('[', start)
  const close = source.indexOf(']', open)
  if (open < 0 || close < 0) throw new Error('vitest.config.ts 的 test.include 数组解析失败')
  const body = source.slice(open + 1, close)
  const literals = [...body.matchAll(/['"`]([^'"`]+)['"`]/g)].map((m) => m[1])
  // 加固：只看「以 src/ 开头、以 .spec.ts 结尾、不含 *」的条目，
  // 避免误采注释里形似路径的引号串或未来引入的通配条目
  return literals.filter((p) => p.startsWith('src/') && p.endsWith('.spec.ts') && !p.includes('*'))
}

function fail(lines) {
  console.error('\n[node-specs] ✖ 自检失败：')
  for (const line of lines) console.error(`  - ${line}`)
  console.error('')
  process.exit(1)
}

const includeEntries = readVitestIncludeSrcEntries()

// 自检 A：白名单条目必须真实存在（暴露陈旧条目 → 否则 vitest 侧静默漏跑）
const missing = includeEntries.filter((p) => !existsSync(resolve(REPO, p)))
if (missing.length) {
  fail([
    'vitest.config.ts 的 test.include 含磁盘上不存在的陈旧条目：',
    ...missing.map((p) => `${p}（该文件不存在；请从 test.include 删除以免 vitest 静默漏跑）`),
  ])
}

// 自检 B：被排除的 spec 必须是 vitest 风格，否则说明「为清噪声而误排了真实 node:test spec」
const excludedAbs = new Set(includeEntries.map((p) => resolve(REPO, p)))
const misplaced = [...excludedAbs]
  .filter((abs) => !readFileSync(abs, 'utf8').includes("from 'vitest'"))
  .map((abs) => relative(REPO, abs))
if (misplaced.length) {
  fail([
    '以下 spec 被当作 vitest 风格排除，但文件内容不含 `from \'vitest\'`：',
    ...misplaced.map((p) => `${p}（可能是被误排的 node:test spec；请移出 test.include）`),
  ])
}

const toRun = walkSpecs(SRC)
  .filter((abs) => !excludedAbs.has(abs))
  .sort()

console.log(
  `[node-specs] 采集 ${toRun.length} 个 node:test spec（按 vitest 白名单排除 ${excludedAbs.size} 个 vitest 风格 spec）`,
)

// --test-reporter=spec：显式锁定 spec 报告器。node:test 的默认报告器随环境变化
// （stdout 非 TTY 时回落 TAP，Node 22 = `# tests N`，而 spec 报告器是 `ℹ tests N`），
// 下面的 metric() 按 `ℹ` 解析 → 不锁定会在 CI 上取到 '?'、被误判为「基线漂移」并 exit 2
// （2026-10-08 CI 实测：期望 284/284/0、实际 ?/?/?）。
const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=spec', ...toRun], {
  cwd: REPO,
  encoding: 'utf8',
})
process.stdout.write(result.stdout ?? '')
process.stderr.write(result.stderr ?? '')

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
const metric = (key) => {
  const m = output.match(new RegExp(`^ℹ ${key} (\\d+)`, 'm'))
  return m ? m[1] : '?'
}
console.log(
  `[node-specs] 采集 ${toRun.length}（排除 ${excludedAbs.size} 个 vitest 风格 spec）｜期望基线 ${EXPECTED_BASELINE}，实际 ${metric('tests')}/${metric('pass')}/${metric('fail')}`,
)

// 机器判定：基线漂移（含"残余失败数变化"）必须显式报错，不能只靠人眼比对文本。
// 注意退出码语义：1 = 子进程自身退出码（基线一致时透传，非漂移）；2 = 基线漂移。
const actualBaseline = `${metric('tests')}/${metric('pass')}/${metric('fail')}`
if (actualBaseline !== EXPECTED_BASELINE) {
  console.error(
    `\n[node-specs] ✖ 基线漂移：期望 ${EXPECTED_BASELINE}，实际 ${actualBaseline}。` +
      `\n  （fail 大于基线值 0 = 新增回归，请先定位；新增/删除 spec 导致计数变化须同步本常量与注释）\n`,
  )
  process.exit(2)
}

process.exit(result.status ?? 1)
