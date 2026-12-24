export const STRATEGY_STARTING_BALANCE = 5000
export const COMBINED_STARTING_BALANCE = 30000

export const STRATEGY_KEYS = [
  'momentum_call',
  'covered_call',
  'cash_secured_put',
  'vertical_spread',
  'protective_collar',
  'iron_condor',
] as const

export type StrategyKey = (typeof STRATEGY_KEYS)[number]

export interface StrategyDefinition {
  key: StrategyKey
  label: string
  description: string
  color: string
}

export const STRATEGIES: readonly StrategyDefinition[] = [
  {
    key: 'momentum_call',
    label: 'Momentum Call',
    description: 'Long directional calls targeting breakout momentum setups.',
    color: '#38bdf8',
  },
  {
    key: 'covered_call',
    label: 'Covered Call',
    description: 'Short OTM calls generating income against underlying stock.',
    color: '#34d399',
  },
  {
    key: 'cash_secured_put',
    label: 'Cash Secured Put',
    description: 'Short puts backed by cash targeting premium decay or entry.',
    color: '#fbbf24',
  },
  {
    key: 'vertical_spread',
    label: 'Vertical Spread',
    description: 'Defined-risk bull/bear call and put spreads (debit or credit).',
    color: '#a78bfa',
  },
  {
    key: 'protective_collar',
    label: 'Protective Collar',
    description: 'Long shares hedged with a protective put financed by a short call.',
    color: '#fb923c',
  },
  {
    key: 'iron_condor',
    label: 'Iron Condor',
    description: 'Range-bound neutral credit spread capturing theta inside wings.',
    color: '#f472b6',
  },
] as const

export const STRATEGY_MAP: Record<StrategyKey, StrategyDefinition> = {
  momentum_call: STRATEGIES[0]!,
  covered_call: STRATEGIES[1]!,
  cash_secured_put: STRATEGIES[2]!,
  vertical_spread: STRATEGIES[3]!,
  protective_collar: STRATEGIES[4]!,
  iron_condor: STRATEGIES[5]!,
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
    if (canon.includes('covered')) return 'covered_call'
    if (canon.includes('secured_put') || canon === 'csp') return 'cash_secured_put'
    if (canon.includes('vertical') || canon.includes('spread')) return 'vertical_spread'
    if (canon.includes('collar')) return 'protective_collar'
    if (canon.includes('condor')) return 'iron_condor'
  }
  return fallback ?? null
}
