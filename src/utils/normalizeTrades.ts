import {
  normalizeStrategyKey,
  STRATEGY_KEYS,
  type StrategyKey,
} from '@/constants/strategies'
import type {
  LedgerTag,
  NormalizedTradesPayload,
  OptionTrade,
  PnlSource,
  RawTradesResponse,
  SheetColumnSpec,
  TradeDirection,
  TradeStatus,
} from '@/types/trade'

export const RECOMMENDED_SHEET_COLUMNS: SheetColumnSpec[] = [
  {
    name: 'timestamp',
    type: 'ISO date / string',
    required: true,
    example: '2026-12-24T14:35:00Z',
    description: 'Timestamp when Gemini evaluated or executed the trade.',
  },
  {
    name: 'run_slot',
    type: 'string',
    required: false,
    example: '2026-12-24_AM',
    description: 'Scheduled automation slot or session identifier.',
  },
  {
    name: 'strategy',
    type: 'StrategyKey',
    required: true,
    example: 'momentum_call',
    description:
      'One of: momentum_call, covered_call, cash_secured_put, vertical_spread, protective_collar, iron_condor.',
  },
  {
    name: 'ticker',
    type: 'string',
    required: true,
    example: 'NVDA',
    description: 'Underlying equity/ETF ticker symbol.',
  },
  {
    name: 'contract',
    type: 'string',
    required: true,
    example: 'NVDA 2027-01-15 $150C',
    description: 'Option contract description or multi-leg structure summary.',
  },
  {
    name: 'action',
    type: 'string',
    required: true,
    example: 'BTO / STO / OPEN / SKIP',
    description: 'Execution action. Use SKIP when no trade met criteria.',
  },
  {
    name: 'quantity',
    type: 'integer',
    required: true,
    example: '1',
    description: 'Contracts traded (use 0 for SKIP rows; excluded from stats).',
  },
  {
    name: 'entry_price',
    type: 'number',
    required: false,
    example: '3.45 or -1.85',
    description: 'Positive = DEBIT paid per share; negative = CREDIT received per share.',
  },
  {
    name: 'exit_price',
    type: 'number | blank',
    required: false,
    example: '5.10 or 0.45',
    description: 'Closing price per share (always >= 0; 0 if expired worthless).',
  },
  {
    name: 'status',
    type: 'OPEN | CLOSED | EXPIRED | blank',
    required: false,
    example: 'CLOSED',
    description: 'Position status. Leave blank for SKIP rows.',
  },
  {
    name: 'pnl',
    type: 'number | blank',
    required: false,
    example: '165.00',
    description: 'Logged realized P&L in USD (recalculated client-side if blank on closed trades).',
  },
  {
    name: 'rationale',
    type: 'string',
    required: false,
    example: '[REALISTIC $5K] Breakout above 20-DMA with rising IV.',
    description: 'Prefix with [REALISTIC $5K] or [THEORETICAL] to badge & filter ledger types.',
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

function normalizeDateString(val: unknown): string {
  const s = parseString(val)
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const d = new Date(s)
  if (!Number.isNaN(d.getTime())) return d.toISOString()
  return s
}

function extractExpirationFromContract(contract: string): string | null {
  const isoMatch = contract.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (isoMatch && isoMatch[1]) return isoMatch[1]
  const slashMatch = contract.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/)
  if (slashMatch && slashMatch[1] && slashMatch[2] && slashMatch[3]) {
    const yearRaw = Number(slashMatch[3])
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw
    const month = String(Number(slashMatch[1])).padStart(2, '0')
    const day = String(Number(slashMatch[2])).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return null
}

const REALISTIC_PREFIX_RE = /^\s*\[REALISTIC\s*\$?5K\]\s*/i
const THEORETICAL_PREFIX_RE = /^\s*\[THEORETICAL\]\s*/i

function parseLedgerTag(rawRationale: string): { ledgerTag: LedgerTag; rationale: string } {
  if (REALISTIC_PREFIX_RE.test(rawRationale)) {
    return {
      ledgerTag: 'REALISTIC_5K',
      rationale: rawRationale.replace(REALISTIC_PREFIX_RE, '').trim(),
    }
  }
  if (THEORETICAL_PREFIX_RE.test(rawRationale)) {
    return {
      ledgerTag: 'THEORETICAL',
      rationale: rawRationale.replace(THEORETICAL_PREFIX_RE, '').trim(),
    }
  }
  return {
    ledgerTag: 'UNTAGGED',
    rationale: rawRationale,
  }
}

function normalizeStatus(rawStatus: string, hasRealizedData: boolean): TradeStatus {
  const s = rawStatus.toUpperCase()
  if (s === 'SKIP' || s.includes('SKIP')) return 'SKIP'
  if (s.includes('EXPIR')) return 'EXPIRED'
  if (s.includes('CLOSE') || s.includes('EXIT') || s.includes('ASSIGN') || s.includes('SETTL')) {
    return 'CLOSED'
  }
  if (s.includes('OPEN') || s.includes('ACTIVE') || s.includes('HOLD')) return 'OPEN'
  return hasRealizedData ? 'CLOSED' : 'OPEN'
}

export function normalizeTradeRow(
  row: Record<string, unknown>,
  rowIndex: number,
  fallbackStrategy?: StrategyKey,
): OptionTrade {
  const idx = buildKeyIndex(row)

  const timestamp =
    normalizeDateString(getField(idx, ['timestamp', 'date', 'trade_date'])) ||
    new Date().toISOString()
  const runSlot = parseString(getField(idx, ['run_slot', 'runSlot', 'slot']))
  const rawStrategy = getField(idx, ['strategy', 'strategy_key', 'tab'])
  const strategy = normalizeStrategyKey(rawStrategy, fallbackStrategy) ?? 'momentum_call'
  const ticker =
    parseString(getField(idx, ['ticker', 'symbol', 'underlying'])).toUpperCase() || '—'
  const contract = parseString(getField(idx, ['contract', 'option_contract', 'position'])) || '—'
  const rawAction = parseString(getField(idx, ['action', 'side'])).toUpperCase()
  const rawQuantity = parseNumber(getField(idx, ['quantity', 'qty', 'contracts']))
  const entryPrice = parseNumber(getField(idx, ['entry_price', 'entryPrice', 'price']))
  const exitPrice = parseNumber(getField(idx, ['exit_price', 'exitPrice']))
  const rawStatus = parseString(getField(idx, ['status', 'state']))
  const explicitPnl = parseNumber(getField(idx, ['pnl', 'realized_pnl', 'profit_loss']))
  const rawRationale = parseString(getField(idx, ['rationale', 'notes', 'reasoning', 'reason']))

  const { ledgerTag, rationale } = parseLedgerTag(rawRationale)
  const expiration = contract !== '—' ? extractExpirationFromContract(contract) : null

  const isSkip =
    rawAction === 'SKIP' ||
    rawStatus.toUpperCase() === 'SKIP' ||
    (rawQuantity === 0 && exitPrice === null && explicitPnl === null)

  const id = `${strategy}-${timestamp}-${runSlot || rowIndex + 1}-${ticker}`

  if (isSkip) {
    return {
      id,
      timestamp,
      runSlot,
      strategy,
      ticker,
      contract,
      action: 'SKIP',
      quantity: 0,
      entryPrice: null,
      exitPrice: null,
      tradeDirection: 'SKIP',
      notional: 0,
      pnl: null,
      pnlPercent: null,
      pnlSource: 'none',
      status: 'SKIP',
      isSkip: true,
      ledgerTag,
      rationale,
      rawRationale,
      expiration,
      raw: row,
    }
  }

  const quantity = rawQuantity !== null ? Math.abs(rawQuantity) : 0
  const tradeDirection: TradeDirection =
    entryPrice !== null && entryPrice < 0 ? 'CREDIT' : 'DEBIT'
  const normalizedExitPrice = exitPrice !== null ? Math.abs(exitPrice) : null
  const notional = entryPrice !== null ? Math.abs(entryPrice) * quantity * 100 : 0

  let pnl: number | null = explicitPnl
  let pnlSource: PnlSource = explicitPnl !== null ? 'logged' : 'none'

  if (pnl === null && entryPrice !== null && normalizedExitPrice !== null && quantity > 0) {
    if (entryPrice < 0) {
      // Credit trade: entry_price < 0, exit_price always >= 0
      pnl = (Math.abs(entryPrice) - normalizedExitPrice) * quantity * 100
    } else {
      // Debit trade: entry_price >= 0
      pnl = (normalizedExitPrice - entryPrice) * quantity * 100
    }
    pnlSource = 'calculated'
  }

  const status = normalizeStatus(rawStatus, pnl !== null || normalizedExitPrice !== null)
  const pnlPercent = pnl !== null && notional > 0 ? (pnl / notional) * 100 : null

  return {
    id,
    timestamp,
    runSlot,
    strategy,
    ticker,
    contract,
    action: rawAction || (tradeDirection === 'CREDIT' ? 'STO' : 'BTO'),
    quantity,
    entryPrice,
    exitPrice: normalizedExitPrice,
    tradeDirection,
    notional,
    pnl,
    pnlPercent,
    pnlSource,
    status,
    isSkip: false,
    ledgerTag,
    rationale,
    rawRationale,
    expiration,
    raw: row,
  }
}

export function createEmptyByStrategy(): Record<StrategyKey, OptionTrade[]> {
  return {
    momentum_call: [],
    covered_call: [],
    cash_secured_put: [],
    vertical_spread: [],
    protective_collar: [],
    iron_condor: [],
  }
}

export function normalizeTradesResponse(response: RawTradesResponse): NormalizedTradesPayload {
  const byStrategy = createEmptyByStrategy()
  const rawByStrategy = response.byStrategy

  const hasStrategyBuckets =
    !!rawByStrategy &&
    STRATEGY_KEYS.some((key) => Array.isArray(rawByStrategy[key]))

  if (hasStrategyBuckets && rawByStrategy) {
    const combined: OptionTrade[] = []
    for (const key of STRATEGY_KEYS) {
      const rows = rawByStrategy[key] ?? []
      const normalized = rows.map((row, idx) => normalizeTradeRow(row, idx, key))
      byStrategy[key] = normalized
      combined.push(...normalized)
    }
    return {
      updatedAt: response.updatedAt,
      count: combined.length,
      byStrategy,
      trades: combined,
    }
  }

  // Safe fallback: group flat `trades` array by normalized `row.strategy`
  const fallbackRows = response.trades ?? []
  const combined: OptionTrade[] = []
  fallbackRows.forEach((row, idx) => {
    const trade = normalizeTradeRow(row, idx)
    byStrategy[trade.strategy].push(trade)
    combined.push(trade)
  })

  return {
    updatedAt: response.updatedAt,
    count: combined.length,
    byStrategy,
    trades: combined,
  }
}
