import {
  STRATEGIES,
  STRATEGY_KEYS,
  STRATEGY_STARTING_BALANCE,
  type StrategyKey,
} from '@/constants/strategies'
import type {
  EquityPoint,
  LedgerTag,
  OptionTrade,
  PortfolioSummary,
  StrategyMetrics,
} from '@/types/trade'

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
  byStrategy: Record<StrategyKey, OptionTrade[]>,
): StrategyMetrics[] {
  return STRATEGIES.map((def) => {
    const rows = byStrategy[def.key]
    const executed = rows.filter((t) => !t.isSkip)
    const skippedTrades = rows.length - executed.length

    const realized = executed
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

    for (const t of realized) {
      const p = t.pnl ?? 0
      netPnl += p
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

    const totalContracts = executed.reduce((acc, t) => acc + t.quantity, 0)
    const openTrades = executed.filter((t) => t.status === 'OPEN').length
    const debitCount = executed.filter((t) => t.tradeDirection === 'DEBIT').length
    const creditCount = executed.filter((t) => t.tradeDirection === 'CREDIT').length
    const totalNotional = executed.reduce((acc, t) => acc + t.notional, 0)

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

    const startingBalance = STRATEGY_STARTING_BALANCE
    const currentBalance = startingBalance + netPnl
    const returnPercent = startingBalance > 0 ? (netPnl / startingBalance) * 100 : 0

    return {
      strategy: def.key,
      label: def.label,
      color: def.color,
      startingBalance,
      currentBalance,
      returnPercent,
      totalTrades: executed.length,
      closedTrades: realized.length,
      openTrades,
      skippedTrades,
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
      debitCount,
      creditCount,
      totalNotional,
    }
  })
}

export function computePortfolioSummary(
  trades: OptionTrade[],
  strategyMetrics: StrategyMetrics[],
  startingBalance: number,
): PortfolioSummary {
  const executed = trades.filter((t) => !t.isSkip)
  const skippedTrades = trades.length - executed.length

  const realized = executed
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

  for (const t of realized) {
    const p = t.pnl ?? 0
    netPnl += p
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

  const totalContracts = executed.reduce((acc, t) => acc + t.quantity, 0)
  const totalNotional = executed.reduce((acc, t) => acc + t.notional, 0)
  const openTrades = executed.filter((t) => t.status === 'OPEN').length
  const decided = wins + losses
  const winRate = decided > 0 ? (wins / decided) * 100 : null
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null
  const avgPnl = realized.length > 0 ? netPnl / realized.length : null
  const maxDrawdown = computeMaxDrawdown(realized)

  const currentBalance = startingBalance + netPnl
  const returnPercent = startingBalance > 0 ? (netPnl / startingBalance) * 100 : 0

  const activeStrategies = strategyMetrics.filter((s) => s.closedTrades > 0)
  const sortedActive = [...activeStrategies].sort((a, b) => b.netPnl - a.netPnl)
  const topStrategy = sortedActive[0] ?? null

  return {
    startingBalance,
    currentBalance,
    returnPercent,
    totalTrades: executed.length,
    closedTrades: realized.length,
    openTrades,
    skippedTrades,
    totalContracts,
    netPnl,
    totalNotional,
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
    maxDrawdown,
    topStrategy,
  }
}

export function computeEquityCurve(
  trades: OptionTrade[],
  startingBalance: number,
): EquityPoint[] {
  const realized = trades
    .filter((t) => !t.isSkip && t.pnl !== null)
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
      balance: startingBalance + cumulative,
      strategy: t.strategy,
      ticker: t.ticker,
      contract: t.contract,
    }
  })
}

export function computeStrategyEquityCurves(
  byStrategy: Record<StrategyKey, OptionTrade[]>,
): Record<StrategyKey, EquityPoint[]> {
  return {
    momentum_call: computeEquityCurve(byStrategy.momentum_call, STRATEGY_STARTING_BALANCE),
    covered_call: computeEquityCurve(byStrategy.covered_call, STRATEGY_STARTING_BALANCE),
    cash_secured_put: computeEquityCurve(byStrategy.cash_secured_put, STRATEGY_STARTING_BALANCE),
    vertical_spread: computeEquityCurve(byStrategy.vertical_spread, STRATEGY_STARTING_BALANCE),
    protective_collar: computeEquityCurve(byStrategy.protective_collar, STRATEGY_STARTING_BALANCE),
    iron_condor: computeEquityCurve(byStrategy.iron_condor, STRATEGY_STARTING_BALANCE),
  }
}

export function filterByStrategyLedger(
  byStrategy: Record<StrategyKey, OptionTrade[]>,
  ledgerFilter: 'ALL' | LedgerTag,
): Record<StrategyKey, OptionTrade[]> {
  if (ledgerFilter === 'ALL') return byStrategy
  const filtered: Record<StrategyKey, OptionTrade[]> = {
    momentum_call: [],
    covered_call: [],
    cash_secured_put: [],
    vertical_spread: [],
    protective_collar: [],
    iron_condor: [],
  }
  for (const key of STRATEGY_KEYS) {
    filtered[key] = byStrategy[key].filter((t) => t.ledgerTag === ledgerFilter)
  }
  return filtered
}

export function computeDaysToExpiration(expiration: string | null): number | null {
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

export function formatLedgerTag(tag: LedgerTag): string {
  if (tag === 'REALISTIC_5K') return 'Realistic $5K'
  if (tag === 'THEORETICAL') return 'Theoretical'
  return 'Untagged'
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

export function formatEntryPrice(value: number | null): string {
  if (value === null) return '—'
  if (value < 0) return `-$${Math.abs(value).toFixed(2)}`
  return `$${value.toFixed(2)}`
}

export function formatContractPrice(value: number | null): string {
  if (value === null) return '—'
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
