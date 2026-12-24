export const STRATEGY_STARTING_BALANCE = 5000

export const STRATEGY_KEYS = [
  'momentum_call',
  'covered_call',
  'cash_secured_put',
  'vertical_spread',
  'protective_collar',
  'iron_condor',
  'pmcc',
  'calendar_spread',
  'long_strangle',
] as const

export type StrategyKey = (typeof STRATEGY_KEYS)[number]

export interface StrategyDefinition {
  key: StrategyKey
  label: string
  shortLabel: string
  description: string
  color: string
}

const MOMENTUM_CALL: StrategyDefinition = {
  key: 'momentum_call',
  label: 'Momentum Call',
  shortLabel: 'Momentum Call',
  description: 'Long directional calls targeting breakout momentum setups.',
  color: '#38bdf8',
}

const COVERED_CALL: StrategyDefinition = {
  key: 'covered_call',
  label: 'Covered Call',
  shortLabel: 'Covered Call',
  description: 'Short OTM calls generating income against underlying stock.',
  color: '#34d399',
}

const CASH_SECURED_PUT: StrategyDefinition = {
  key: 'cash_secured_put',
  label: 'Cash Secured Put',
  shortLabel: 'Cash Secured Put',
  description: 'Short puts backed by cash targeting premium decay or entry.',
  color: '#fbbf24',
}

const VERTICAL_SPREAD: StrategyDefinition = {
  key: 'vertical_spread',
  label: 'Vertical Spread',
  shortLabel: 'Vertical Spread',
  description: 'Defined-risk bull/bear call and put spreads (debit or credit).',
  color: '#a78bfa',
}

const PROTECTIVE_COLLAR: StrategyDefinition = {
  key: 'protective_collar',
  label: 'Protective Collar',
  shortLabel: 'Protective Collar',
  description: 'Long shares hedged with a protective put financed by a short call.',
  color: '#fb923c',
}

const IRON_CONDOR: StrategyDefinition = {
  key: 'iron_condor',
  label: 'Iron Condor',
  shortLabel: 'Iron Condor',
  description: 'Range-bound neutral credit spread capturing theta inside wings.',
  color: '#f472b6',
}

const PMCC: StrategyDefinition = {
  key: 'pmcc',
  label: "Poor Man's Covered Call (PMCC)",
  shortLabel: 'PMCC',
  description: 'Deep ITM LEAPS call paired with a shorter-dated OTM short call.',
  color: '#22d3ee',
}

const CALENDAR_SPREAD: StrategyDefinition = {
  key: 'calendar_spread',
  label: 'Calendar Spread',
  shortLabel: 'Calendar Spread',
  description: 'Horizontal time spread selling near-term decay against a longer-dated leg.',
  color: '#a3e635',
}

const LONG_STRANGLE: StrategyDefinition = {
  key: 'long_strangle',
  label: 'Long Strangle',
  shortLabel: 'Long Strangle',
  description: 'Long OTM call and OTM put targeting large directional volatility moves.',
  color: '#e879f9',
}

export const STRATEGIES: readonly StrategyDefinition[] = [
  MOMENTUM_CALL,
  COVERED_CALL,
  CASH_SECURED_PUT,
  VERTICAL_SPREAD,
  PROTECTIVE_COLLAR,
  IRON_CONDOR,
  PMCC,
  CALENDAR_SPREAD,
  LONG_STRANGLE,
] as const

export const STRATEGY_MAP: Record<StrategyKey, StrategyDefinition> = {
  momentum_call: MOMENTUM_CALL,
  covered_call: COVERED_CALL,
  cash_secured_put: CASH_SECURED_PUT,
  vertical_spread: VERTICAL_SPREAD,
  protective_collar: PROTECTIVE_COLLAR,
  iron_condor: IRON_CONDOR,
  pmcc: PMCC,
  calendar_spread: CALENDAR_SPREAD,
  long_strangle: LONG_STRANGLE,
}

const STRATEGY_ALIAS_LOOKUP = new Map<string, StrategyKey>()

function canonicalizeStrategy(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

for (const def of STRATEGIES) {
  STRATEGY_ALIAS_LOOKUP.set(def.key, def.key)
  STRATEGY_ALIAS_LOOKUP.set(canonicalizeStrategy(def.label), def.key)
  STRATEGY_ALIAS_LOOKUP.set(canonicalizeStrategy(def.shortLabel), def.key)
}

export function normalizeStrategyKey(
  value: unknown,
  fallback?: StrategyKey,
): StrategyKey | null {
  if (typeof value === 'string' && value.trim() !== '') {
    const canon = canonicalizeStrategy(value)
    const exact = STRATEGY_ALIAS_LOOKUP.get(canon)
    if (exact) return exact
    if (canon.includes('momentum')) return 'momentum_call'
    if (canon.includes('pmcc') || canon.includes('poor_man')) return 'pmcc'
    if (canon.includes('covered')) return 'covered_call'
    if (canon.includes('secured_put') || canon === 'csp') return 'cash_secured_put'
    if (canon.includes('calendar')) return 'calendar_spread'
    if (canon.includes('strangle')) return 'long_strangle'
    if (canon.includes('vertical') || canon.includes('spread')) return 'vertical_spread'
    if (canon.includes('collar')) return 'protective_collar'
    if (canon.includes('condor')) return 'iron_condor'
  }
  return fallback ?? null
}
