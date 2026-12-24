<script setup lang="ts">
import { computed, ref } from 'vue'
import type { OptionTrade } from '@/types/trade'
import {
  formatContractPrice,
  formatCurrency,
  formatDate,
  formatPercent,
  formatSignedCurrency,
  isBuyAction,
} from '@/utils/analytics'

const props = defineProps<{
  trades: OptionTrade[]
  colorMap: Record<string, string>
}>()

const emit = defineEmits<{
  select: [trade: OptionTrade]
}>()

type SortKey = 'timestamp' | 'symbol' | 'action' | 'strategy' | 'contracts' | 'price' | 'exitPrice' | 'pnl' | 'status'

const searchQuery = ref('')
const actionFilter = ref<'ALL' | 'BUY' | 'SELL'>('ALL')
const typeFilter = ref<'ALL' | 'CALL' | 'PUT'>('ALL')
const statusFilter = ref<'ALL' | 'OPEN' | 'CLOSED' | 'EXPIRED'>('ALL')

const sortKey = ref<SortKey>('timestamp')
const sortDir = ref<'asc' | 'desc'>('desc')

function toggleSort(key: SortKey) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = key === 'symbol' || key === 'strategy' ? 'asc' : 'desc'
  }
}

function sortIndicator(key: SortKey): string {
  if (sortKey.value !== key) return '↕'
  return sortDir.value === 'asc' ? '↑' : '↓'
}

const filteredTrades = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const filtered = props.trades.filter((t) => {
    if (actionFilter.value === 'BUY' && !isBuyAction(t.action)) return false
    if (actionFilter.value === 'SELL' && isBuyAction(t.action)) return false
    if (typeFilter.value !== 'ALL' && t.optionType !== typeFilter.value) return false
    if (statusFilter.value !== 'ALL' && t.status !== statusFilter.value) return false
    if (q) {
      const hay = `${t.symbol} ${t.strategy} ${t.notes} ${t.strike} ${t.expiration} ${t.action} ${t.optionType} ${t.id}`.toLowerCase()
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
      case 'symbol':
        return a.symbol.localeCompare(b.symbol) * mult
      case 'action':
        return a.action.localeCompare(b.action) * mult
      case 'strategy':
        return a.strategy.localeCompare(b.strategy) * mult
      case 'contracts':
        return (a.contracts - b.contracts) * mult
      case 'price':
        return (a.price - b.price) * mult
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
    actionFilter.value !== 'ALL' ||
    typeFilter.value !== 'ALL' ||
    statusFilter.value !== 'ALL',
)

function clearFilters() {
  searchQuery.value = ''
  actionFilter.value = 'ALL'
  typeFilter.value = 'ALL'
  statusFilter.value = 'ALL'
}

function statusBadgeClass(status: OptionTrade['status']): string {
  if (status === 'OPEN') return 'badge-open'
  if (status === 'EXPIRED') return 'badge-expired'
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
          placeholder="Search ticker, strike, strategy, or rationale..."
          aria-label="Search trades"
        />
      </div>

      <div class="filter-group">
        <select v-model="actionFilter" class="filter-select" aria-label="Filter by action">
          <option value="ALL">All Actions</option>
          <option value="BUY">Buy (BTO/BTC/BUY)</option>
          <option value="SELL">Sell (STO/STC/SELL)</option>
        </select>

        <select v-model="typeFilter" class="filter-select" aria-label="Filter by option type">
          <option value="ALL">Calls &amp; Puts</option>
          <option value="CALL">Calls Only</option>
          <option value="PUT">Puts Only</option>
        </select>

        <select v-model="statusFilter" class="filter-select" aria-label="Filter by status">
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="CLOSED">Closed</option>
          <option value="EXPIRED">Expired</option>
        </select>

        <button v-if="hasActiveFilters" type="button" class="btn btn-sm" @click="clearFilters">
          Clear
        </button>
      </div>
    </div>

    <div class="blotter-count">
      Showing <strong class="mono">{{ filteredTrades.length }}</strong> of
      <strong class="mono">{{ trades.length }}</strong> contracts
      <span class="hint">· Click any row for full rationale &amp; raw sheet row</span>
    </div>

    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('timestamp')">
                Date <span class="sort-ind">{{ sortIndicator('timestamp') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('symbol')">
                Contract <span class="sort-ind">{{ sortIndicator('symbol') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('action')">
                Action <span class="sort-ind">{{ sortIndicator('action') }}</span>
              </button>
            </th>
            <th>
              <button type="button" class="sort-btn" @click="toggleSort('strategy')">
                Strategy <span class="sort-ind">{{ sortIndicator('strategy') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('contracts')">
                Qty <span class="sort-ind">{{ sortIndicator('contracts') }}</span>
              </button>
            </th>
            <th class="num">
              <button type="button" class="sort-btn" @click="toggleSort('price')">
                Entry / Notional <span class="sort-ind">{{ sortIndicator('price') }}</span>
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
            <td colspan="9" class="empty-row">No option contracts match your filters.</td>
          </tr>
          <tr
            v-for="trade in filteredTrades"
            :key="trade.id"
            class="trade-row"
            tabindex="0"
            @click="emit('select', trade)"
            @keydown.enter="emit('select', trade)"
          >
            <td class="cell-date mono">{{ formatDate(trade.timestamp) }}</td>
            <td>
              <div class="contract-main">
                <span class="symbol">{{ trade.symbol }}</span>
                <span class="mono strike">
                  ${{ Number.isInteger(trade.strike) ? trade.strike : trade.strike.toFixed(2)
                  }}{{ trade.optionType === 'CALL' ? 'C' : 'P' }}
                </span>
                <span class="badge" :class="trade.optionType === 'CALL' ? 'badge-call' : 'badge-put'">
                  {{ trade.optionType }}
                </span>
              </div>
              <div v-if="trade.expiration" class="contract-exp mono">
                Exp {{ trade.expiration }}
              </div>
            </td>
            <td>
              <span class="badge" :class="isBuyAction(trade.action) ? 'badge-buy' : 'badge-sell'">
                {{ trade.action }}
              </span>
            </td>
            <td>
              <span class="strategy-chip">
                <span
                  class="strategy-dot"
                  :style="{ backgroundColor: colorMap[trade.strategy] ?? '#38bdf8' }"
                ></span>
                <span>{{ trade.strategy }}</span>
              </span>
            </td>
            <td class="num mono">{{ trade.contracts }}</td>
            <td class="num">
              <div class="mono primary-val">{{ formatContractPrice(trade.price) }}</div>
              <div class="mono sub-val">{{ formatCurrency(trade.notional, 0) }}</div>
            </td>
            <td class="num mono">
              {{ trade.exitPrice !== null ? formatContractPrice(trade.exitPrice) : '—' }}
            </td>
            <td class="num">
              <template v-if="trade.pnl !== null">
                <div
                  class="mono primary-val"
                  :class="trade.pnl > 0 ? 'text-pos' : trade.pnl < 0 ? 'text-neg' : ''"
                >
                  {{ formatSignedCurrency(trade.pnl) }}
                </div>
                <div
                  v-if="trade.pnlPercent !== null"
                  class="mono sub-val"
                  :class="trade.pnlPercent > 0 ? 'text-pos' : trade.pnlPercent < 0 ? 'text-neg' : ''"
                >
                  {{ formatPercent(trade.pnlPercent, true) }}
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
  min-width: 880px;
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

.strike {
  color: var(--text-secondary);
  font-size: 12px;
}

.contract-exp {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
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
  padding: 36px 16px !important;
  color: var(--text-muted);
}
</style>

