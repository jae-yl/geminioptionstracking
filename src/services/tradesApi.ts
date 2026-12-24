import type { RawTradesResponse } from '@/types/trade'

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function sanitizeRowArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter(isRecord)
}

export async function fetchTrades(): Promise<RawTradesResponse> {
  const url = import.meta.env.VITE_TRADES_API_URL
  if (!url) throw new Error('VITE_TRADES_API_URL is not configured')
  // Keep request simple (no custom headers) so Apps Script does not reject CORS preflight OPTIONS
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: unknown = await res.json()

  if (!isRecord(data)) {
    throw new Error('Unexpected response format: expected a JSON object from Apps Script')
  }

  if (typeof data.error === 'string' && data.error.trim() !== '') {
    throw new Error(data.error)
  }

  const hasByStrategy = isRecord(data.byStrategy)
  const hasTrades = Array.isArray(data.trades)

  if (!hasByStrategy && !hasTrades) {
    throw new Error(
      'Unexpected response format: expected { updatedAt, count, byStrategy: {...}, trades: [...] }',
    )
  }

  let byStrategy: Partial<Record<string, Record<string, unknown>[]>> | undefined
  if (hasByStrategy && isRecord(data.byStrategy)) {
    byStrategy = {}
    for (const [key, value] of Object.entries(data.byStrategy)) {
      byStrategy[key] = sanitizeRowArray(value)
    }
  }

  const trades = hasTrades ? sanitizeRowArray(data.trades) : undefined

  const fallbackCount = byStrategy
    ? Object.values(byStrategy).reduce((sum, rows) => sum + (rows?.length ?? 0), 0)
    : (trades?.length ?? 0)

  return {
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    count: typeof data.count === 'number' ? data.count : fallbackCount,
    byStrategy,
    trades,
  }
}
