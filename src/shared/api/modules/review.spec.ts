import { beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../request', () => ({ default: { get: requestMock.get } }))

import { reviewReportApi, reviewRerunApi } from './review'

const row = {
  report_type: 'review',
  report_date: '2026-12-17',
  content: { five_questions: { schema_version: 'five_questions.v1', date: '2026-12-17' } },
}

describe('reviewReportApi.getByDate', () => {
  beforeEach(() => {
    requestMock.get.mockReset()
  })

  it('调用 GET /agent/report/review/:date 并返回解包后的报告行', async () => {
    requestMock.get.mockResolvedValue(row)
    const result = await reviewReportApi.getByDate('2026-12-17')
    expect(requestMock.get).toHaveBeenCalledWith('/agent/report/review/2026-12-17')
    expect(result).toBe(row)
  })

  it('未解包信封 {code:200,data:row} 也兼容取出报告行', async () => {
    requestMock.get.mockResolvedValue({ code: 200, data: row })
    const result = await reviewReportApi.getByDate('2026-12-17')
    expect(result).toBe(row)
  })

  it('data 为 null 或空信封时返回 null（无数据不抛）', async () => {
    requestMock.get.mockResolvedValueOnce(null)
    expect(await reviewReportApi.getByDate('2026-12-17')).toBeNull()

    requestMock.get.mockResolvedValueOnce({ code: 0, data: null })
    expect(await reviewReportApi.getByDate('2026-12-17')).toBeNull()

    requestMock.get.mockResolvedValueOnce({ code: 404, message: '报告未生成', data: null })
    expect(await reviewReportApi.getByDate('2026-12-17')).toBeNull()
  })

  it('后端无数据返回「报告未生成」错误时按 null 处理', async () => {
    requestMock.get.mockRejectedValue(new Error('报告未生成'))
    expect(await reviewReportApi.getByDate('2026-12-17')).toBeNull()
  })

  it('网络/服务异常继续抛出供页面展示错误态', async () => {
    const err = new Error('服务异常(500): 内部错误')
    requestMock.get.mockRejectedValue(err)
    await expect(reviewReportApi.getByDate('2026-12-17')).rejects.toBe(err)
  })
})

describe('现有 reviewRerunApi 不被破坏', () => {
  beforeEach(() => {
    requestMock.get.mockReset()
  })

  it('list 与 getByDate 仍可用', async () => {
    requestMock.get.mockResolvedValueOnce({ items: [] })
    expect(await reviewRerunApi.list()).toEqual({ items: [] })
    expect(requestMock.get).toHaveBeenCalledWith('/agent/review-rerun', { params: { limit: 30 } })

    requestMock.get.mockResolvedValueOnce(null)
    expect(await reviewRerunApi.getByDate('2026-12-17')).toBeNull()
    expect(requestMock.get).toHaveBeenCalledWith('/agent/review-rerun/2026-12-17')
  })
})
