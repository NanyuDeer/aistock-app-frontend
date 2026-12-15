import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import path from 'node:path'
import { createServer } from 'vite'

test('大盘溯源读取固定走公开 review 报告接口', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), 'src'),
      },
    },
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    const calls: string[] = []

    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve(null)
    }) as typeof request.get

    try {
      await agentModule.agentApi.getMarketTraceReview('2026-07-31')
    } finally {
      request.get = originalGet
    }

    assert.deepEqual(calls, ['/agent/report/review/2026-07-31'])
  } finally {
    await server.close()
  }
})

test('sendMessage 支持 forceDeep 透传（HTTP 降级对齐 WS）', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    // pinia 需与测试运行环境隔离，避免 Node ESM 与 vite resolver 双实例导致
    // getActivePinia() 找不到 active pinia（useUserStore 依赖全局 active pinia）
    ssr: { noExternal: ['pinia'] },
  })

  try {
    // 通过 vite 模块图获取 pinia，保证与 agent.ts 依赖的 pinia 同一实例
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalPost = request.post
    const calls: Array<{ url: string; data: unknown; config: unknown }> = []

    request.post = ((url: string, data?: unknown, config?: unknown) => {
      calls.push({ url, data, config })
      return Promise.resolve({ content: 'ok', session_id: 's1' })
    }) as typeof request.post

    try {
      await agentModule.agentApi.sendMessage('深度分析一下600519', 's1', { forceDeep: true })
    } finally {
      request.post = originalPost
    }

    assert.deepEqual(calls, [{
      url: '/agent/chat/message',
      data: { message: '深度分析一下600519', session_id: 's1', force_deep: true },
      config: { timeout: 120000 }, // 56f631e 超时 15s→120s 后需同步断言
    }])
  } finally {
    await server.close()
  }
})

test('getTokenUsageSummary 请求公开累计端点 /chat/usage/summary', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { noExternal: ['pinia'] },
  })

  try {
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    const calls: string[] = []
    const summary = { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300, turn_count: 5 }

    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve(summary)
    }) as typeof request.get

    try {
      const res = await agentModule.agentApi.getTokenUsageSummary()
      assert.deepEqual(calls, ['/chat/usage/summary'])
      assert.deepEqual(res, summary)
    } finally {
      request.get = originalGet
    }
  } finally {
    await server.close()
  }
})

// ── P10 线 6：会话维度用量 ──

test('getChatSessionUsage 走 GET /chat/usage/sessions 并返回 items', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    // pinia 需与测试运行环境隔离，避免 Node ESM 与 vite resolver 双实例导致
    // getActivePinia() 找不到 active pinia（agent.ts 依赖 useUserStore）
    ssr: { noExternal: ['pinia'] },
  })

  try {
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    const calls: string[] = []
    const items = [
      { session_id: 'app_1', title: '今天大盘怎么样', total_tokens: 1500, turn_count: 5, last_used_at: '2026-08-05T02:00:00.000Z' },
    ]
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve({ items })
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getChatSessionUsage()
      assert.deepEqual(res, { items })
    } finally {
      request.get = originalGet
    }
    assert.deepEqual(calls, ['/chat/usage/sessions'])
  } finally {
    await server.close()
  }
})

test('getChatSessionUsage 失败返回空 items（不抛）', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { noExternal: ['pinia'] },
  })

  try {
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    request.get = (() => Promise.reject(new Error('401'))) as typeof request.get
    try {
      // 不应 reject（内部 catch 静默返回空 items）
      const res = await agentModule.agentApi.getChatSessionUsage()
      assert.deepEqual(res, { items: [] })
    } finally {
      request.get = originalGet
    }
  } finally {
    await server.close()
  }
})

test('createAgentWebSocket URL 携带 token query（P0 WS 握手鉴权）', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const savedUni = (globalThis as Record<string, unknown>).uni
    let capturedUrl = ''
    ;(globalThis as Record<string, unknown>).uni = {
      getStorageSync: () => 'tok_abc',
      connectSocket: (opts: { url: string }) => { capturedUrl = opts.url; return {} },
    }
    try {
      const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
      agentModule.createAgentWebSocket()
    } finally {
      ;(globalThis as Record<string, unknown>).uni = savedUni
    }
    assert.match(capturedUrl, /\/chat\?token=tok_abc$/)
  } finally {
    await server.close()
  }
})

test('getChatAnalysisReport 解包拦截器返回体（正常态 body / 空态 null）', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { noExternal: ['pinia'] },
  })

  try {
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    const calls: string[] = []

    // 正常态：拦截器对 {code:0, data: report} 已解包为 report body → 方法原样返回
    const report = { id: 42, report_type: 'chat_analysis', report_date: '2026-08-02', content: { schema_version: '2.0' } }
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve(report)
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getChatAnalysisReport(42)
      assert.deepEqual(res, report)
    } finally {
      request.get = originalGet
    }

    // 空态：拦截器对 {code:0, data:null} 返回整个信封对象 → 方法必须判 null
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve({ code: 0, data: null })
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getChatAnalysisReport(999)
      assert.strictEqual(res, null)
    } finally {
      request.get = originalGet
    }

    assert.deepEqual(calls, ['/agent/report/chat/42', '/agent/report/chat/999'])
  } finally {
    await server.close()
  }
})

test('getBriefing 解包拦截器返回体（信封原样 / 空态 null / data 包裹兼容）', async () => {
  const server = await createServer({
    root: process.cwd(),
    configFile: false,
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { noExternal: ['pinia'] },
  })

  try {
    const piniaModule = await server.ssrLoadModule('pinia')
    piniaModule.setActivePinia(piniaModule.createPinia())
    const requestModule = await server.ssrLoadModule('/src/shared/api/request.ts')
    const agentModule = await server.ssrLoadModule('/src/shared/api/modules/agent.ts')
    const request = requestModule.default
    const originalGet = request.get
    const calls: string[] = []
    const envelope = {
      schema_version: 'briefing.v1',
      slot: 'pre',
      date: '2026-11-20',
      generated_at: '2026-11-20T09:10:00+08:00',
      audio_path: null,
      display_report: { summary: '测试', details: '' },
      evening_extras: null,
    }

    // 正常态：拦截器已解包为信封 body → 原样返回
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve(envelope)
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getBriefing('pre', '2026-11-20')
      assert.deepEqual(res, envelope)
    } finally {
      request.get = originalGet
    }

    // 空态：拦截器对 {code:0,data:null} 会回退成整个响应体 → 必须判 null，
    // 否则 briefing 页会误判"已找到报告"而停止向前回退最近交易日
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve({ code: 0, data: null })
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getBriefing('pre', '2026-11-22')
      assert.strictEqual(res, null)
    } finally {
      request.get = originalGet
    }

    // 兼容未解包形态：{ data: 信封 } → 返回内层信封
    request.get = ((url: string) => {
      calls.push(url)
      return Promise.resolve({ code: 0, data: envelope })
    }) as typeof request.get
    try {
      const res = await agentModule.agentApi.getBriefing('post', '2026-11-20')
      assert.deepEqual(res, envelope)
    } finally {
      request.get = originalGet
    }

    assert.deepEqual(calls, [
      '/agent/briefing/pre/2026-11-20',
      '/agent/briefing/pre/2026-11-22',
      '/agent/briefing/post/2026-11-20',
    ])
  } finally {
    await server.close()
  }
})

// ── 节奏大师（契约 #4/#6）：源码断言（对齐 MorningContent.spec.ts 先例） ──

const source = readFileSync(new URL('./agent.ts', import.meta.url), 'utf8')

test('agent.ts 提供节奏大师类型与读取方法（契约 #4/#6）', () => {
  assert.match(source, /getRhythmMaster/)
  assert.match(source, /\/agent\/rhythm-master\/\$\{/)
  assert.match(source, /refresh_slot/)
  assert.match(source, /rhythm_card/)
  assert.match(source, /after_close.*morning.*midday/)
})
