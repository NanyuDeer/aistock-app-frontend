import request from '../request'

export interface MacroReading {
  indicator: string
  name: string
  period: string
  forecast: number | null
  actual: number | null
  gap: number | null
  unit: string | null
  revision: 'up' | 'down' | 'flat' | 'insufficient'
  delta: number | null
  slope: number | null
  observedAt: string
  publicDate?: string | null
  isBackfill: boolean
}

export function getMacroExpectations(cutoff?: string) {
  return request.get<{ cutoff: string; sampleSize: number; items: MacroReading[] }>(
    '/macro/expectations', { params: cutoff ? { cutoff } : {} },
  )
}
