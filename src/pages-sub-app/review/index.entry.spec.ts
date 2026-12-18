import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = process.cwd()

function readRepoFile(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), 'utf8').replace(/\r\n/g, '\n')
}

describe('交易复盘页 → 研判详情入口', () => {
  it('每张卡片展示「查看研判详情」并通过 uni.navigateTo 带 date 跳转', () => {
    const source = readRepoFile('src/pages-sub-app/review/index.vue')
    expect(source).toContain('查看研判详情')
    expect(source).toMatch(/@tap="goJudgment\(item\.date\)"/)
    expect(source).toContain("uni.navigateTo({ url: '/pages-sub-app/review/judgment?date=' + encodeURIComponent(date) })")
    expect(source).toMatch(/function goJudgment\(date: string\)/)
  })

  it('pages.json 在 pages-sub-app 分包注册 review/judgment 路由', () => {
    const pagesJson = JSON.parse(readRepoFile('src/pages.json')) as {
      subPackages: Array<{
        root: string
        pages: Array<{ path: string; style?: Record<string, unknown> }>
      }>
    }
    const subApp = pagesJson.subPackages.find((pkg) => pkg.root === 'pages-sub-app')
    expect(subApp).toBeTruthy()
    const reviewIndex = subApp!.pages.find((p) => p.path === 'review/index')
    const judgment = subApp!.pages.find((p) => p.path === 'review/judgment')
    expect(reviewIndex).toBeTruthy()
    expect(judgment).toBeTruthy()
    const style = judgment!.style as {
      navigationBarTitleText?: string
      disableScroll?: boolean
      'app-plus'?: { bounce?: string; animationType?: string; animationDuration?: number }
    }
    const indexStyle = reviewIndex!.style as {
      'app-plus'?: { bounce?: string; animationType?: string; animationDuration?: number }
    }
    expect(style.navigationBarTitleText).toBe('研判详情')
    expect(style.disableScroll).toBe(true)
    expect(style['app-plus']?.animationType).toBe(indexStyle['app-plus']?.animationType)
    expect(style['app-plus']?.animationDuration).toBe(indexStyle['app-plus']?.animationDuration)
    expect(style['app-plus']?.bounce).toBe(indexStyle['app-plus']?.bounce)
  })
})
