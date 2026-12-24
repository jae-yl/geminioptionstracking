import type { StrategyKey } from '@/constants/strategies'

export type LedgerTag = 'REALISTIC_5K' | 'THEORETICAL' | 'UNTAGGED'
export type TradeDirection = 'DEBIT' | 'CREDIT' | 'SKIP'
export type TradeStatus = 'OPEN' | 'CLOSED' | 'EXPIRED' | 'SKIP'
export type PnlSource = 'logged' | 'calculated' | 'none'

export interface RawTradesResponse {
  updatedAt: string
  count: number
  byStrategy?: Partial<Record<string, Record<string, unknown>[]>>
  trades?: Record<string, unknown>[]
}

export interface OptionTrade {
  id: string
  timestamp: string
  runSlot: string
  strategy: StrategyKey
  ticker: string
  contract: string
  action: string
  quantity: number
  entryPrice: number | null
  exitPrice: number | null
  tradeDirection: TradeDirection
  notional: number
  pnl: number | null
  pnlPercent: number | null
  pnlSource: PnlSource
  status: TradeStatus
  isSkip: boolean
  ledgerTag: LedgerTag
  rationale: string
  rawRationale: string
  expiration: string | null
  raw: Record<string, unknown>
}

export interface NormalizedTradesPayload {
  updatedAt: string
  count: number
  byStrategy: Record<StrategyKey, OptionTrade[]>
  trades: OptionTrade[]
}

export interface StrategyMetrics {
  strategy: StrategyKey
  label: string
  color: string
  startingBalance: number
  currentBalance: number
  returnPercent: number
  totalTrades: number
  closedTrades: number
  openTrades: number
  skippedTrades: number
  totalContracts: number
  wins: number
  losses: number
  breakeven: number
  winRate: number | null
  netPnl: number
  grossProfit: number
  grossLoss: number
  profitFactor: number | null
  avgPnl: number | null
  avgWin: number | null
  avgLoss: number | null
  expectancy: number | null
  maxDrawdown: number
  bestTrade: number | null
  worstTrade: number | null
  debitCount: number
  creditCount: number
  totalNotional: number
}

export interface PortfolioSummary {
  startingBalance: number
  currentBalance: number
  returnPercent: number
  totalTrades: number
  closedTrades: number
  openTrades: number
  skippedTrades: number
  totalContracts: number
  netPnl: number
  totalNotional: number
  wins: number
  losses: number
  breakeven: number
  winRate: number | null
  grossProfit: number
  grossLoss: number
  profitFactor: number | null
  avgPnl: number | null
  bestTrade: number | null
  worstTrade: number | null
  maxDrawdown: number
  topStrategy: StrategyMetrics | null
}

export interface EquityPoint {
  index: number
  timestamp: string
  dateLabel: string
  tradePnl: number
  cumulativePnl: number
  balance: number
  strategy: StrategyKey
  ticker: string
  contract: string
}

export interface SheetColumnSpec {
  name: string
  type: string
  required: boolean
  example: string
  description: string
}
