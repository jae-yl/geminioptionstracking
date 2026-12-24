import type {
  EquityPoint,
  OptionTrade,
  PortfolioSummary,
  StrategyMetrics,
  TradeAction,
} from '@/types/trade'
import { formatContractLabel } from '@/utils/normalizeTrades'

export const STRATEGY_PALETTE = [
  '#38bdf8', // sky
  '#a78bfa', // violet
  '#fbbf24', // amber
  '#34d399', // emerald
  '#f472b6', // pink
  '#fb923c', // orange
  '#22d3ee', // cyan
  '#a3e635', // lime
]

export function getStrategyColorMap(strategies: string[]): Record<string, string> {
  const unique = [...new Set(strategies)].sort((a, b) => a.localeCompare(b))
  const map: Record<string, string> = {}
  unique.forEach((name, idx) => {
    const color = STRATEGY_PALETTE[idx % STRATEGY_PALETTE.length] ?? '#38bdf8'
    map[name] = color
  })
  return map
}

export function isBuyAction(action: TradeAction): boolean {
  return action === 'BTO' || action === 'BTC' || action === 'BUY'
}

function getTimestampMs(timestamp: string): number {
  const d = new Date(timestamp)
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

function computeMaxDrawdown(sortedRealized: OptionTrade[]): number {
  let peak = 0
  let cumulative = 0
  let maxDd = 0
  for (const t of sortedRealized) {
    cumulative += t.pnl ?? 0
    if (cumulative > peak) peak = cumulative
    const dd = peak - cumulative
    if (dd > maxDd) maxDd = dd
  }
  return maxDd
}

export function computeStrategyMetrics(
  trades: OptionTrade[],
  colorMap: Record<string, string>,
): StrategyMetrics[] {
  const groups = new Map<string, OptionTrade[]>()
  for (const trade of trades) {
    const existing = groups.get(trade.strategy)
    if (existing) {
      existing.push(trade)
    } else {
      groups.set(trade.strategy, [trade])
    }
  }

  const results: StrategyMetrics[] = []
  for (const [strategy, groupTrades] of groups.entries()) {
    const realized = groupTrades
      .filter((t) => t.pnl !== null)
      .sort((a, b) => getTimestampMs(a.timestamp) - getTimestampMs(b.timestamp))

    let wins = 0
    let losses = 0
    let breakeven = 0
    let grossProfit = 0
    let grossLoss = 0
    let netPnl = 0
    let bestTrade: number | null = null
    let worstTrade: number | null = null
    let realizedNotional = 0

    for (const t of realized) {
      const p = t.pnl ?? 0
      netPnl += p
      realizedNotional += t.notional
      if (p > 0) {
        wins += 1
        grossProfit += p
      } else if (p < 0) {
        losses += 1
        grossLoss += Math.abs(p)
      } else {
        breakeven += 1
      }
      if (bestTrade === null || p > bestTrade) bestTrade = p
      if (worstTrade === null || p < worstTrade) worstTrade = p
    }

    const totalContracts = groupTrades.reduce((acc, t) => acc + t.contracts, 0)
    const openTrades = groupTrades.filter((t) => t.status === 'OPEN').length
    const callCount = groupTrades.filter((t) => t.optionType === 'CALL').length
    const putCount = groupTrades.filter((t) => t.optionType === 'PUT').length
    const totalNotional = groupTrades.reduce((acc, t) => acc + t.notional, 0)

    const decided = wins + losses
    const winRate = decided > 0 ? (wins / decided) * 100 : null
    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null
    const avgPnl = realized.length > 0 ? netPnl / realized.length : null
    const avgWin = wins > 0 ? grossProfit / wins : null
    const avgLoss = losses > 0 ? grossLoss / losses : null
    const expectancy =
      decided > 0 && winRate !== null
        ? (wins / decided) * (avgWin ?? 0) - (losses / decided) * (avgLoss ?? 0)
        : null
    const maxDrawdown = computeMaxDrawdown(realized)
    const roiPercent = realizedNotional > 0 ? (netPnl / realizedNotional) * 100 : null

    results.push({
      strategy,
      color: colorMap[strategy] ?? '#38bdf8',
      totalTrades: groupTrades.length,
      closedTrades: realized.length,
      openTrades,
      totalContracts,
      wins,
      losses,
      breakeven,
      winRate,
      netPnl,
      grossProfit,
      grossLoss,
      profitFactor,
      avgPnl,
      avgWin,
      avgLoss,
      expectancy,
      maxDrawdown,
      bestTrade,
      worstTrade,
      callCount,
      putCount,
      totalNotional,
      roiPercent,
    })
  }

  return results.sort((a, b) => b.netPnl - a.netPnl)
}

export function computePortfolioSummary(
  trades: OptionTrade[],
  strategyMetrics: StrategyMetrics[],
): PortfolioSummary {
  const realized = trades.filter((t) => t.pnl !== null)
  let wins = 0
  let losses = 0
  let breakeven = 0
  let grossProfit = 0
  let grossLoss = 0
  let netPnl = 0
  let realizedNotional = 0
  let bestTrade: number | null = null
  let worstTrade: number | null = null

  for (const t of realized) {
    const p = t.pnl ?? 0
    netPnl += p
    realizedNotional += t.notional
    if (p > 0) {
      wins += 1
      grossProfit += p
    } else if (p < 0) {
      losses += 1
      grossLoss += Math.abs(p)
    } else {
      breakeven += 1
    }
    if (bestTrade === null || p > bestTrade) bestTrade = p
    if (worstTrade === null || p < worstTrade) worstTrade = p
  }

  const totalContracts = trades.reduce((acc, t) => acc + t.contracts, 0)
  const totalNotional = trades.reduce((acc, t) => acc + t.notional, 0)
  const openTrades = trades.filter((t) => t.status === 'OPEN').length
  const decided = wins + losses
  const winRate = decided > 0 ? (wins / decided) * 100 : null
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null
  const avgPnl = realized.length > 0 ? netPnl / realized.length : null
  const roiPercent = realizedNotional > 0 ? (netPnl / realizedNotional) * 100 : null
  const topStrategy = strategyMetrics[0] ?? null

  return {
    totalTrades: trades.length,
    closedTrades: realized.length,
    openTrades,
    totalContracts,
    netPnl,
    totalNotional,
    roiPercent,
    wins,
    losses,
    breakeven,
    winRate,
    grossProfit,
    grossLoss,
    profitFactor,
    avgPnl,
    bestTrade,
    worstTrade,
    topStrategy,
  }
}

export function computeEquityCurve(trades: OptionTrade[]): EquityPoint[] {
  const realized = trades
    .filter((t) => t.pnl !== null)
    .sort((a, b) => getTimestampMs(a.timestamp) - getTimestampMs(b.timestamp))

  let cumulative = 0
  return realized.map((t, index) => {
    const tradePnl = t.pnl ?? 0
    cumulative += tradePnl
    return {
      index,
      timestamp: t.timestamp,
      dateLabel: formatShortDate(t.timestamp),
      tradePnl,
      cumulativePnl: cumulative,
      strategy: t.strategy,
      contractLabel: formatContractLabel(t),
    }
  })
}

export function computeStrategyEquityCurves(
  trades: OptionTrade[],
): Record<string, EquityPoint[]> {
  const grouped = new Map<string, OptionTrade[]>()
  for (const t of trades) {
    if (t.pnl === null) continue
    const list = grouped.get(t.strategy)
    if (list) {
      list.push(t)
    } else {
      grouped.set(t.strategy, [t])
    }
  }

  const curves: Record<string, EquityPoint[]> = {}
  for (const [strategy, list] of grouped.entries()) {
    curves[strategy] = computeEquityCurve(list)
  }
  return curves
}

export function computeDaysToExpiration(expiration: string): number | null {
  if (!expiration) return null
  const match = expiration.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  let expDate: Date
  if (match && match[1] && match[2] && match[3]) {
    expDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  } else {
    expDate = new Date(expiration)
  }
  if (Number.isNaN(expDate.getTime())) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffMs = expDate.getTime() - today.getTime()
  return Math.round(diffMs / 86_400_000)
}

export function formatCurrency(value: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: maxDecimals === 0 ? 0 : 2,
    maximumFractionDigits: maxDecimals,
  }).format(value)
}

export function formatSignedCurrency(value: number, maxDecimals = 2): string {
  const formatted = formatCurrency(Math.abs(value), maxDecimals)
  if (value > 0) return `+${formatted}`
  if (value < 0) return `-${formatted}`
  return formatted
}

export function formatContractPrice(value: number): string {
  return `$${value.toFixed(2)}`
}

export function formatPercent(value: number | null, signed = false): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
}

export function formatProfitFactor(value: number | null): string {
  if (value === null) return '—'
  if (!Number.isFinite(value)) return '∞'
  return value.toFixed(2)
}

export function formatShortDate(value: string): string {
  if (!value) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parts = value.split('-')
    const month = Number(parts[1] ?? 1)
    const day = Number(parts[2] ?? 1)
    const d = new Date(Number(parts[0] ?? 2026), month - 1, day)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatDate(value: string): string {
  if (!value) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parts = value.split('-')
    const d = new Date(Number(parts[0] ?? 2026), Number(parts[1] ?? 1) - 1, Number(parts[2] ?? 1))
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateTime(value: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeTime(value: string): string {
  if (!value) return 'Never'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diffSec < 10) return 'just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return formatDate(value)
}

