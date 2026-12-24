import type {
  OptionTrade,
  OptionType,
  SheetColumnSpec,
  TradeAction,
  TradeStatus,
} from '@/types/trade'

export const RECOMMENDED_SHEET_COLUMNS: SheetColumnSpec[] = [
  {
    name: 'id',
    type: 'string',
    required: false,
    example: 'TRD-2026-001',
    description: 'Unique order or trade identifier (auto-generated if omitted).',
  },
  {
    name: 'timestamp',
    type: 'ISO date / string',
    required: true,
    example: '2026-12-20T14:35:00Z',
    description: 'Date and time the contract was executed.',
  },
  {
    name: 'strategy',
    type: 'string',
    required: true,
    example: 'Momentum Calls',
    description: 'Name of the Gemini strategy for side-by-side comparison.',
  },
  {
    name: 'symbol',
    type: 'string',
    required: true,
    example: 'NVDA',
    description: 'Underlying ticker symbol.',
  },
  {
    name: 'optionType',
    type: 'CALL | PUT',
    required: true,
    example: 'CALL',
    description: 'Contract type (CALL/C or PUT/P).',
  },
  {
    name: 'strike',
    type: 'number',
    required: true,
    example: '145',
    description: 'Option strike price in USD.',
  },
  {
    name: 'expiration',
    type: 'YYYY-MM-DD',
    required: true,
    example: '2027-01-15',
    description: 'Contract expiration date.',
  },
  {
    name: 'action',
    type: 'BTO | STC | STO | BTC | BUY | SELL',
    required: true,
    example: 'BTO',
    description: 'Order side/direction (Buy/Sell to Open/Close).',
  },
  {
    name: 'contracts',
    type: 'integer',
    required: true,
    example: '2',
    description: 'Number of option contracts traded (100 shares each).',
  },
  {
    name: 'price',
    type: 'number',
    required: true,
    example: '3.45',
    description: 'Entry fill price per share (premium before 100x multiplier).',
  },
  {
    name: 'exitPrice',
    type: 'number | blank',
    required: false,
    example: '5.10',
    description: 'Closing fill price per share if trade is closed.',
  },
  {
    name: 'fees',
    type: 'number',
    required: false,
    example: '1.30',
    description: 'Total commissions and regulatory fees for the trade.',
  },
  {
    name: 'pnl',
    type: 'number | blank',
    required: false,
    example: '328.70',
    description: 'Realized P&L in USD. Auto-calculated from price & exitPrice if blank.',
  },
  {
    name: 'status',
    type: 'OPEN | CLOSED | EXPIRED',
    required: false,
    example: 'CLOSED',
    description: 'Position lifecycle state (inferred from exitPrice/pnl if blank).',
  },
  {
    name: 'notes',
    type: 'string',
    required: false,
    example: 'Breakout above 20-day high with elevated IV rank.',
    description: 'Gemini agent rationale or execution notes.',
  },
]

export function getSheetHeaderTsv(): string {
  return RECOMMENDED_SHEET_COLUMNS.map((c) => c.name).join('\t')
}

function canonicalKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function buildKeyIndex(row: Record<string, unknown>): Map<string, unknown> {
  const map = new Map<string, unknown>()
  for (const [k, v] of Object.entries(row)) {
    const ck = canonicalKey(k)
    if (!map.has(ck)) {
      map.set(ck, v)
    }
  }
  return map
}

function getField(index: Map<string, unknown>, aliases: string[]): unknown {
  for (const alias of aliases) {
    const val = index.get(canonicalKey(alias))
    if (val !== undefined && val !== null && val !== '') {
      return val
    }
  }
  return undefined
}

function parseNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null
  }
  if (typeof val !== 'string') return null
  const trimmed = val.trim()
  if (!trimmed || trimmed === '-' || trimmed === 'N/A' || trimmed === 'n/a') return null
  const isParenNegative = trimmed.startsWith('(') && trimmed.endsWith(')')
  const cleaned = trimmed.replace(/[$,%\s()]/g, '')
  const num = Number(cleaned)
  if (!Number.isFinite(num)) return null
  return isParenNegative ? -Math.abs(num) : num
}

function parseString(val: unknown): string {
  if (typeof val === 'string') return val.trim()
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  return ''
}

function normalizeOptionType(val: unknown): OptionType {
  const s = parseString(val).toUpperCase()
  if (s === 'P' || s.startsWith('PUT')) return 'PUT'
  return 'CALL'
}

function normalizeAction(val: unknown): TradeAction {
  const s = parseString(val)
    .toUpperCase()
    .replace(/[\s_-]+/g, ' ')
    .trim()
  if (s === 'BTO' || s === 'BUY TO OPEN' || s === 'OPEN LONG') return 'BTO'
  if (s === 'STC' || s === 'SELL TO CLOSE' || s === 'CLOSE LONG') return 'STC'
  if (s === 'STO' || s === 'SELL TO OPEN' || s === 'SHORT' || s === 'WRITE') return 'STO'
  if (s === 'BTC' || s === 'BUY TO CLOSE' || s === 'COVER') return 'BTC'
  if (s.includes('SELL')) return 'SELL'
  return 'BUY'
}

function normalizeStatus(val: unknown, hasRealizedData: boolean): TradeStatus {
  const s = parseString(val).toUpperCase()
  if (s.includes('EXPIR')) return 'EXPIRED'
  if (s.includes('CLOSE') || s.includes('FILL') || s.includes('EXIT') || s.includes('ASSIGN')) {
    return 'CLOSED'
  }
  if (s.includes('OPEN') || s.includes('ACTIVE') || s.includes('HOLD')) return 'OPEN'
  return hasRealizedData ? 'CLOSED' : 'OPEN'
}

function normalizeDateString(val: unknown): string {
  const s = parseString(val)
  if (!s) return ''
  // Preserve pure YYYY-MM-DD strings without timezone shifting
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const d = new Date(s)
  if (!Number.isNaN(d.getTime())) return d.toISOString()
  return s
}

function normalizeExpiration(val: unknown): string {
  const s = parseString(val)
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})T/)
  if (isoMatch && isoMatch[1]) return isoMatch[1]
  const d = new Date(s)
  if (!Number.isNaN(d.getTime())) {
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return s
}

export function normalizeTrade(row: Record<string, unknown>, rowIndex: number): OptionTrade {
  const idx = buildKeyIndex(row)

  const rawId = parseString(getField(idx, ['id', 'orderId', 'tradeId', 'order_id', 'trade_id']))
  const timestamp =
    normalizeDateString(
      getField(idx, ['timestamp', 'date', 'tradeDate', 'openedAt', 'executedAt', 'createdAt', 'time']),
    ) || new Date().toISOString()
  const symbol =
    parseString(getField(idx, ['symbol', 'ticker', 'underlying', 'stock', 'asset'])).toUpperCase() ||
    'UNKNOWN'
  const optionType = normalizeOptionType(
    getField(idx, ['optionType', 'type', 'callPut', 'putCall', 'right', 'contractType']),
  )
  const strike = parseNumber(getField(idx, ['strike', 'strikePrice'])) ?? 0
  const expiration = normalizeExpiration(
    getField(idx, ['expiration', 'expiry', 'expDate', 'expirationDate', 'exp']),
  )
  const action = normalizeAction(getField(idx, ['action', 'side', 'direction', 'orderAction']))
  const contractsRaw = parseNumber(getField(idx, ['contracts', 'quantity', 'qty', 'size', 'count']))
  const contracts = contractsRaw !== null && contractsRaw !== 0 ? Math.abs(contractsRaw) : 1
  const price = parseNumber(
    getField(idx, ['price', 'entryPrice', 'fillPrice', 'premium', 'openPrice', 'avgPrice']),
  ) ?? 0
  const exitPrice = parseNumber(
    getField(idx, ['exitPrice', 'closePrice', 'closingPrice', 'sellPrice']),
  )
  const fees = parseNumber(getField(idx, ['fees', 'commission', 'fee', 'commissions'])) ?? 0
  const explicitPnl = parseNumber(
    getField(idx, ['pnl', 'realizedPnl', 'profitLoss', 'profit', 'netPnl', 'pl', 'gainLoss']),
  )
  const strategy =
    parseString(getField(idx, ['strategy', 'strategyName', 'algo', 'model', 'playbook'])) ||
    'Default Strategy'
  const notes = parseString(
    getField(idx, ['notes', 'rationale', 'reasoning', 'comment', 'thesis', 'reason', 'summary']),
  )

  const notional = Math.abs(contracts * price * 100)

  let pnl: number | null = explicitPnl
  if (pnl === null && exitPrice !== null) {
    const isShortOpening = action === 'STO' || action === 'SELL'
    const diff = isShortOpening ? price - exitPrice : exitPrice - price
    pnl = diff * contracts * 100 - fees
  }

  const status = normalizeStatus(
    getField(idx, ['status', 'state', 'positionStatus']),
    pnl !== null || exitPrice !== null,
  )

  const pnlPercent = pnl !== null && notional > 0 ? (pnl / notional) * 100 : null

  return {
    id: rawId || `${symbol}-${strike}${optionType[0] ?? 'C'}-${rowIndex + 1}`,
    timestamp,
    symbol,
    optionType,
    strike,
    expiration,
    action,
    contracts,
    price,
    exitPrice,
    fees,
    notional,
    pnl,
    pnlPercent,
    status,
    strategy,
    notes,
    raw: row,
  }
}

export function normalizeTrades(rows: Record<string, unknown>[]): OptionTrade[] {
  return rows.map((row, idx) => normalizeTrade(row, idx))
}

export function formatContractLabel(trade: OptionTrade): string {
  const cp = trade.optionType === 'CALL' ? 'C' : 'P'
  const strikeStr = Number.isInteger(trade.strike)
    ? String(trade.strike)
    : trade.strike.toFixed(2).replace(/\.?0+$/, '')
  const exp = trade.expiration ? ` ${trade.expiration}` : ''
  return `${trade.symbol} $${strikeStr}${cp}${exp}`
}

