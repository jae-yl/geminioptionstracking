import type { RawTradesResponse } from '@/types/trade'

export async function fetchTrades(): Promise<RawTradesResponse> {
  const url = import.meta.env.VITE_TRADES_API_URL
  if (!url) throw new Error('VITE_TRADES_API_URL is not configured')
  // Keep request simple (no custom headers) so Apps Script does not reject CORS preflight OPTIONS
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: unknown = await res.json()
  if (
    !data ||
    typeof data !== 'object' ||
    !('trades' in data) ||
    !Array.isArray((data as { trades: unknown }).trades)
  ) {
    throw new Error('Unexpected response format: expected { updatedAt, count, trades: [...] }')
  }
  const typed = data as {
    updatedAt?: unknown
    count?: unknown
    trades: unknown[]
  }
  return {
    updatedAt: typeof typed.updatedAt === 'string' ? typed.updatedAt : new Date().toISOString(),
    count: typeof typed.count === 'number' ? typed.count : typed.trades.length,
    trades: typed.trades.filter(
      (row): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row),
    ),
  }
}

