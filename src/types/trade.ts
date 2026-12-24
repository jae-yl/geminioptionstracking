export type OptionType = 'CALL' | 'PUT'
export type TradeAction = 'BTO' | 'STC' | 'STO' | 'BTC' | 'BUY' | 'SELL'
export type TradeStatus = 'OPEN' | 'CLOSED' | 'EXPIRED'

export interface RawTradesResponse {
  updatedAt: string
  count: number
  trades: Record<string, unknown>[]
}

export interface OptionTrade {
  id: string
  timestamp: string
  symbol: string
  optionType: OptionType
  strike: number
  expiration: string
  action: TradeAction
  contracts: number
  price: number
  exitPrice: number | null
  fees: number
  notional: number
  pnl: number | null
  pnlPercent: number | null
  status: TradeStatus
  strategy: string
  notes: string
  raw: Record<string, unknown>
}

export interface StrategyMetrics {
  strategy: string
  color: string
  totalTrades: number
  closedTrades: number
  openTrades: number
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
  callCount: number
  putCount: number
  totalNotional: number
  roiPercent: number | null
}

export interface PortfolioSummary {
  totalTrades: number
  closedTrades: number
  openTrades: number
  totalContracts: number
  netPnl: number
  totalNotional: number
  roiPercent: number | null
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
  topStrategy: StrategyMetrics | null
}

export interface EquityPoint {
  index: number
  timestamp: string
  dateLabel: string
  tradePnl: number
  cumulativePnl: number
  strategy: string
  contractLabel: string
}

export interface SheetColumnSpec {
  name: string
  type: string
  required: boolean
  example: string
  description: string
}

