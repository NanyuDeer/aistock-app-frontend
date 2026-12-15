import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import path from 'node:path'
import { createServer } from 'vite'

const source = readFileSync(new URL('./useBriefingCard.ts', import.meta.url), 'utf8')

test('Brief 卡片统一走 briefing.v1 信封与薄投射层', () => {
  assert.match(source, /import \{ shanghaiDateString, shanghaiDateTimeParts \} from '\.\/tradingTime'/)
  assert.match(source, /const \{ hour, minute \} = shanghaiDateTimeParts\(date\)/)
  assert.match(source, /fixedDate \?\? shanghaiDateString\(\)/)
  assert.match(source, /agentApi\.getBriefing/)
  assert.match(source, /toBriefingCardModel/)
  assert.match(source, /fetchBriefingWithFallback/)
  assert.doesNotMatch(source, /agentApi\.getBrief\b/)
  assert.doesNotMatch(source, /getReport\('midday'\)/)
  assert.doesNotMatch(source, /parseBriefingReport|parseMiddayReport/)
})

test('Brief 卡片在上海早间/午间/晚报时段自动切换类型', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  })

  try {
    const module = await server.ssrLoadModule('/src/shared/utils/useBriefingCard.ts')
    // 10:00 → 晨报
    assert.equal(module.briefingTypeAtShanghaiTime(new Date('2026-07-24T02:00:00Z')), 'morning')
    // 12:00 → 午间报
    assert.equal(module.briefingTypeAtShanghaiTime(new Date('2026-07-24T04:00:00Z')), 'midday')
    // 15:29 → 午间报；15:30 → 晚报
    assert.equal(module.briefingTypeAtShanghaiTime(new Date('2026-07-24T07:29:00Z')), 'midday')
    assert.equal(module.briefingTypeAtShanghaiTime(new Date('2026-07-24T07:30:00Z')), 'evening')
    assert.deepEqual(module.SLOT_BY_HOME_TYPE, {
      morning: 'pre',
      midday: 'mid',
      evening: 'post',
    })
  } finally {
    await server.close()
  }
})
