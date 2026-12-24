<script setup lang="ts">
import { computed, ref } from 'vue'
import { STRATEGY_MAP } from '@/constants/strategies'
import type { OptionTrade } from '@/types/trade'
import {
  formatContractPrice,
  formatCurrency,
  formatDate,
  formatEntryPrice,
  formatLedgerTag,
  formatPercent,
  formatSignedCurrency,
} from '@/utils/analytics'

const props = defineProps<{
  trades: OptionTrade[]
  showStrategy?: boolean
  emptyMessage?: string
}>()

const emit = defineEmits<{
  select: [trade: OptionTrade]
}>()

type SortKey =
  | 'timestamp'
  | 'ticker'
  | 'action'
  | 'strategy'
  | 'ledgerTag'
  | 'quantity'
  | 'entryPrice'
  | 'exitPrice'
  | 'pnl'
  | 'status'

const searchQuery = ref('')
const directionFilter = ref<'ALL' | 'DEBIT' | 'CREDIT'>('ALL')
const statusFilter = ref<'ALL' | 'OPEN' | 'CLOSED' | 'EXPIRED' | 'SKIP'>('ALL')
const showSkips = ref(true)

const sortKey = ref<SortKey>('timestamp')
const sortDir = ref<'asc' | 'desc'>('desc')

function toggleSort(key: SortKey) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = key === 'ticker' || key === 'strategy' ? 'asc' : 'desc'
  }
}

function sortIndicator(key: SortKey): string {
  if (sortKey.value !== key) return '↕'
  return sortDir.value === 'asc' ? '↑' : '↓'
}

const skipCountTotal = computed(() => props.trades.filter((t) => t.isSkip).length)
const executedCountTotal = computed(() => props.trades.length - skipCountTotal.value)

const filteredTrades = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const filtered = props.trades.filter((t) => {
    if (statusFilter.value === 'SKIP') {
      if (!t.isSkip) return false
    } else {
      if (!showSkips.value && t.isSkip) return false
      if (statusFilter.value !== 'ALL' && t.status !== statusFilter.value) return false
    }
    if (directionFilter.value !== 'ALL' && t.tradeDirection !== directionFilter.value) return false
    if (q) {
      const stratLabel = STRATEGY_MAP[t.strategy].label
      const hay =
        `${t.ticker} ${t.contract} ${t.runSlot} ${t.strategy} ${stratLabel} ${t.action} ${t.rawRationale}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const mult = sortDir.value === 'asc' ? 1 : -1
  return filtered.sort((a, b) => {
    switch (sortKey.value) {
      case 'timestamp': {
        const ta = new Date(a.timestamp).getTime()
        const tb = new Date(b.timestamp).getTime()
        return ((Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb)) * mult
      }
      case 'ticker':
        return a.ticker.localeCompare(b.ticker) * mult
      case 'action':
        return a.action.localeCompare(b.action) * mult
      case 'strategy':
        return STRATEGY_MAP[a.strategy].label.localeCompare(STRATEGY_MAP[b.strategy].label) * mult
      case 'ledgerTag':
        return a.ledgerTag.localeCompare(b.ledgerTag) * mult
      case 'quantity':
        return (a.quantity - b.quantity) * mult
      case 'entryPrice':
        return ((a.entryPrice ?? -Infinity) - (b.entryPrice ?? -Infinity)) * mult
      case 'exitPrice':
        return ((a.exitPrice ?? -Infinity) - (b.exitPrice ?? -Infinity)) * mult
      case 'pnl':
        return ((a.pnl ?? -Infinity) - (b.pnl ?? -Infinity)) * mult
      case 'status':
        return a.status.localeCompare(b.status) * mult
    }
  })
})

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim() !== '' ||
    directionFilter.value !== 'ALL' ||
    statusFilter.value !== 'ALL' ||
    !showSkips.value,
)

function clearFilters() {
  searchQuery.value = ''
  directionFilter.value = 'ALL'
  statusFilter.value = 'ALL'
  showSkips.value = true
}

function actionBadgeClass(trade: OptionTrade): string {
  if (trade.isSkip) return 'badge-skip'
  if (trade.action === 'HOLD') return 'badge-open'
  if (trade.tradeDirection === 'CREDIT' || trade.action.includes('SELL') || trade.action === 'STO') {
    return 'badge-sell'
  }
  return 'badge-buy'
}

function statusBadgeClass(status: OptionTrade['status']): string {
  if (status === 'OPEN') return 'badge-open'
  if (status === 'EXPIRED') return 'badge-expired'
  if (status === 'SKIP') return 'badge-skip'
  return 'badge-closed'
}
</script>

<template>
  <section class="blotter card">
    <div class="blotter-toolbar">
      <div class="search-box">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" stroke-linecap="round" />
        </svg>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search ticker, contract, run slot, or rationale..."
          aria-label="Search trades"
        />
      </div>

      <div class="filter-group">
        <select v-model="directionFilter" class="filter-select" aria-label="Filter by direction">
          <option value="ALL">Debit &amp; Credit</option>
          <option value="DEBIT">Debit Only (+)</option>
          <option value="CREDIT">Credit Only (-)</option>
        </select>

        <select v-model="statusFilter" class="filter-select" aria-label="Filter by status">
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="CLOSED">Closed</option>
          <option value="EXPIRED">Expired</option>
          <option value="SKIP">SKIP Rows Only</option>
        </select>

        <button
          v-if="skipCountTotal > 0 && statusFilter !== 'SKIP'"
          type="button"
          class="btn btn-sm"
          :class="{ 'btn-active': showSkips }"
          @click="showSkips = !showSkips"
        >
          {{ showSkips ? 'Hide' : 'Show' }} SKIP ({{ skipCountTotal }})
        </button>

        <button v-if="hasActiveFilters" type="button" class="btn btn-sm" @click="clearFilters">
          Clear
        </button>
      </div>
    </div>

    <div class="blotter-count">
      Showing <strong class="mono">{{ filteredTrades.length }}</strong> rows
      (<strong class="mono">{{ executedCountTotal }}</strong> executed
      <template v-if="skipCountTotal > 0">
        · <strong class="mono">{{ skipCountTotal }}</strong> SKIP excluded from win rate &amp; P&amp;L
      </template>)
      <span class="hint">· Click any row for rationale &amp; raw 12-column sheet data</span>
    </div>

    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('timestamp')">
                Date / Slot <span class="sort-ind">{{ sortIndicator('timestamp') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('ticker')">
                Ticker / Contract <span class="sort-ind">{{ sortIndicator('ticker') }}</span>
              </button>
            </th>
            <th v-if="showStrategy">
              <button type="button" class="sort-btn" @click="toggleSort('strategy')">
                Strategy <span class="sort-ind">{{ sortIndicator('strategy') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('action')">
                Action <span class="sort-ind">{{ sortIndicator('action') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('ledgerTag')">
                Ledger <span class="sort-ind">{{ sortIndicator('ledgerTag') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('quantity')">
                Qty <span class="sort-ind">{{ sortIndicator('quantity') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('entryPrice')">
                Entry Price <span class="sort-ind">{{ sortIndicator('entryPrice') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('exitPrice')">
                Exit <span class="sort-ind">{{ sortIndicator('exitPrice') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('pnl')">
                P&amp;L <span class="sort-ind">{{ sortIndicator('pnl') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('status')">
                Status <span class="sort-ind">{{ sortIndicator('status') }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredTrades.length === 0">
            <td :colspan="showStrategy ? 10 : 9" class="empty-row">
              {{ emptyMessage || 'No rows match your current filters.' }}
            </td>
          </tr>
          <tr
            v-for="trade in filteredTrades"
            :key="trade.id"
            class="trade-row"
            :class="{ 'row-skip': trade.isSkip }"
            tabindex="0"
            @click="emit('select', trade)"
            @keydown.enter="emit('select', trade)"
          >
            <td class="cell-date">
              <div class="mono">{{ formatDate(trade.timestamp) }}</div>
              <div v-if="trade.runSlot" class="slot-text mono">{{ trade.runSlot }}</div>
            </td>
            <td>
              <div class="contract-main">
                <span class="symbol">{{ trade.ticker }}</span>
                <span
                  v-if="!trade.isSkip"
                  class="badge"
                  :class="trade.tradeDirection === 'CREDIT' ? 'badge-credit' : 'badge-debit'"
                >
                  {{ trade.tradeDirection }}
                </span>
              </div>
              <div class="contract-desc">
                {{ trade.isSkip ? trade.rationale || 'No trade — SKIP' : trade.contract }}
              </div>
            </td>
            <td v-if="showStrategy">
              <span class="strategy-chip">
                <span
                  class="strategy-dot"
                  :style="{ backgroundColor: STRATEGY_MAP[trade.strategy].color }"
                ></span>
                <span>{{ STRATEGY_MAP[trade.strategy].shortLabel }}</span>
              </span>
            </td>
            <td>
              <span class="badge" :class="actionBadgeClass(trade)">
                {{ trade.action }}
              </span>
            </td>
            <td>
              <span
                v-if="trade.ledgerTag !== 'UNTAGGED'"
                class="badge"
                :class="
                  trade.ledgerTag === 'REALISTIC_5K' ? 'badge-realistic' : 'badge-theoretical'
                "
              >
                {{ formatLedgerTag(trade.ledgerTag) }}
              </span>
              <span v-else class="text-muted">—</span>
            </td>
            <td class="num mono">{{ trade.isSkip ? '0' : trade.quantity }}</td>
            <td class="num">
              <template v-if="!trade.isSkip && trade.entryPrice !== null">
                <div
                  class="mono primary-val"
                  :class="trade.tradeDirection === 'CREDIT' ? 'text-pos' : ''"
                >
                  {{ formatEntryPrice(trade.entryPrice) }}
                </div>
                <div class="mono sub-val">{{ formatCurrency(trade.notional, 0) }}</div>
              </template>
              <span v-else class="text-muted">—</span>
            </td>
            <td class="num mono">
              {{
                !trade.isSkip && trade.exitPrice !== null
                  ? formatContractPrice(trade.exitPrice)
                  : '—'
              }}
            </td>
            <td class="num">
              <template v-if="!trade.isSkip && trade.pnl !== null">
                <div
                  class="mono primary-val"
                  :class="trade.pnl > 0 ? 'text-pos' : trade.pnl < 0 ? 'text-neg' : ''"
                >
                  {{ formatSignedCurrency(trade.pnl) }}
                </div>
                <div class="mono sub-val">
                  <span
                    :class="
                      (trade.pnlPercent ?? 0) > 0
                        ? 'text-pos'
                        : (trade.pnlPercent ?? 0) < 0
                          ? 'text-neg'
                          : ''
                    "
                  >
                    {{ formatPercent(trade.pnlPercent, true) }}
                  </span>
                  <span
                    v-if="trade.pnlSource === 'calculated'"
                    title="Calculated client-side from entry & exit price"
                  >
                    · calc
                  </span>
                </div>
              </template>
              <span v-else class="text-muted">—</span>
            </td>
            <td>
              <span class="badge" :class="statusBadgeClass(trade.status)">
                {{ trade.status }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.blotter {
  overflow: hidden;
}

.blotter-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--border-subtle);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
  padding: 7px 12px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  color: var(--text-muted);
}

.search-box:focus-within {
  border-color: rgba(56, 189, 248, 0.5);
}

.search-box input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 13px;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-select {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 7px 10px;
  font-size: 12px;
  color: var(--text-primary);
  outline: none;
}

.filter-select:focus {
  border-color: rgba(56, 189, 248, 0.5);
}

.blotter-count {
  padding: 8px 16px;
  font-size: 12px;
  color: var(--text-secondary);
  background-color: rgba(12, 18, 27, 0.45);
  border-bottom: 1px solid var(--border-subtle);
}

.hint {
  color: var(--text-muted);
  margin-left: 4px;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 940px;
}

.data-table th {
  padding: 10px 14px;
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border-subtle);
  background-color: rgba(12, 18, 27, 0.65);
  white-space: nowrap;
}

.data-table th.num,
.data-table td.num {
  text-align: right;
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
}

.sort-btn:hover {
  color: var(--text-primary);
}

.sort-ind {
  font-size: 10px;
  opacity: 0.7;
}

.trade-row {
  border-bottom: 1px solid rgba(31, 42, 60, 0.65);
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.trade-row:hover {
  background-color: var(--bg-surface-hover);
}

.trade-row.row-skip {
  opacity: 0.72;
}

.trade-row.row-skip:hover {
  opacity: 1;
}

.trade-row:last-child {
  border-bottom: none;
}

.data-table td {
  padding: 11px 14px;
  vertical-align: middle;
  font-size: 13px;
}

.cell-date {
  white-space: nowrap;
  color: var(--text-secondary);
  font-size: 12px;
}

.slot-text {
  font-size: 10.5px;
  color: var(--text-muted);
  margin-top: 2px;
}

.contract-main {
  display: flex;
  align-items: center;
  gap: 7px;
  white-space: nowrap;
}

.symbol {
  font-weight: 700;
  color: var(--text-primary);
}

.contract-desc {
  font-size: 11.5px;
  color: var(--text-secondary);
  margin-top: 2px;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.strategy-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  white-space: nowrap;
}

.strategy-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.primary-val {
  font-weight: 600;
  color: var(--text-primary);
}

.sub-val {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 1px;
}

.empty-row {
  text-align: center;
  padding: 38px 16px !important;
  color: var(--text-muted);
}
</style>
