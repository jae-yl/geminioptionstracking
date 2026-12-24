<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import TopBar from '@/components/TopBar.vue'
import KpiStrip from '@/components/KpiStrip.vue'
import EquityCurveChart from '@/components/EquityCurveChart.vue'
import TradeBlotterTable from '@/components/TradeBlotterTable.vue'
import StrategyComparisonView from '@/components/StrategyComparisonView.vue'
import OpenPositionsView from '@/components/OpenPositionsView.vue'
import TradeDetailModal from '@/components/TradeDetailModal.vue'
import SheetSchemaModal from '@/components/SheetSchemaModal.vue'
import {
  COMBINED_STARTING_BALANCE,
  STRATEGIES,
  STRATEGY_MAP,
  STRATEGY_STARTING_BALANCE,
  type StrategyKey,
} from '@/constants/strategies'
import { SAMPLE_TRADES_RESPONSE } from '@/data/sampleTrades'
import { fetchTrades } from '@/services/tradesApi'
import type { LedgerTag, NormalizedTradesPayload, OptionTrade } from '@/types/trade'
import {
  computePortfolioSummary,
  computeStrategyMetrics,
  filterByStrategyLedger,
  formatCurrency,
  formatDateTime,
  formatPercent,
  formatSignedCurrency,
} from '@/utils/analytics'
import { createEmptyByStrategy, normalizeTradesResponse } from '@/utils/normalizeTrades'

const apiUrl = import.meta.env.VITE_TRADES_API_URL ?? ''

const dataMode = ref<'live' | 'sample'>('live')
const activeStrategyTab = ref<'all' | StrategyKey>('all')
const allViewSubTab = ref<'leaderboard' | 'blotter' | 'open'>('leaderboard')
const singleViewSubTab = ref<'blotter' | 'open'>('blotter')
const ledgerFilter = ref<'ALL' | LedgerTag>('ALL')
const autoRefresh = ref(false)

const loading = ref(false)
const error = ref<string | null>(null)
const livePayload = ref<NormalizedTradesPayload>({
  updatedAt: '',
  count: 0,
  byStrategy: createEmptyByStrategy(),
  trades: [],
})

const selectedTrade = ref<OptionTrade | null>(null)
const showSchemaModal = ref(false)

let refreshTimer: number | null = null

async function loadLiveTrades() {
  loading.value = true
  error.value = null
  try {
    const res = await fetchTrades()
    livePayload.value = normalizeTradesResponse(res)
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to fetch trades'
  } finally {
    loading.value = false
  }
}

function handleManualRefresh() {
  if (dataMode.value === 'sample') {
    dataMode.value = 'live'
  }
  void loadLiveTrades()
}

function startAutoRefresh() {
  stopAutoRefresh()
  refreshTimer = window.setInterval(() => {
    if (dataMode.value === 'live' && !loading.value) {
      void loadLiveTrades()
    }
  }, 60_000)
}

function stopAutoRefresh() {
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer)
    refreshTimer = null
  }
}

watch(autoRefresh, (enabled) => {
  if (enabled) startAutoRefresh()
  else stopAutoRefresh()
})

watch(activeStrategyTab, () => {
  singleViewSubTab.value = 'blotter'
})

const samplePayload = computed<NormalizedTradesPayload>(() =>
  normalizeTradesResponse(SAMPLE_TRADES_RESPONSE),
)

const activePayload = computed<NormalizedTradesPayload>(() =>
  dataMode.value === 'live' ? livePayload.value : samplePayload.value,
)

const liveExecutedCount = computed(
  () => livePayload.value.trades.filter((t) => !t.isSkip).length,
)

const ledgerCounts = computed(() => {
  const all = activePayload.value.trades
  return {
    ALL: all.length,
    REALISTIC_5K: all.filter((t) => t.ledgerTag === 'REALISTIC_5K').length,
    THEORETICAL: all.filter((t) => t.ledgerTag === 'THEORETICAL').length,
    UNTAGGED: all.filter((t) => t.ledgerTag === 'UNTAGGED').length,
  }
})

const filteredByStrategy = computed<Record<StrategyKey, OptionTrade[]>>(() =>
  filterByStrategyLedger(activePayload.value.byStrategy, ledgerFilter.value),
)

const filteredAllTrades = computed<OptionTrade[]>(() => [
  ...filteredByStrategy.value.momentum_call,
  ...filteredByStrategy.value.covered_call,
  ...filteredByStrategy.value.cash_secured_put,
  ...filteredByStrategy.value.vertical_spread,
  ...filteredByStrategy.value.protective_collar,
  ...filteredByStrategy.value.iron_condor,
])

const strategyMetricsList = computed(() => computeStrategyMetrics(filteredByStrategy.value))

const activeStrategyDef = computed(() =>
  activeStrategyTab.value === 'all' ? null : STRATEGY_MAP[activeStrategyTab.value],
)

const activeStrategyMetrics = computed(() => {
  if (activeStrategyTab.value === 'all') return null
  return strategyMetricsList.value.find((m) => m.strategy === activeStrategyTab.value) ?? null
})

const activeTrades = computed<OptionTrade[]>(() => {
  if (activeStrategyTab.value === 'all') return filteredAllTrades.value
  return filteredByStrategy.value[activeStrategyTab.value]
})

const activeStartingBalance = computed(() =>
  activeStrategyTab.value === 'all' ? COMBINED_STARTING_BALANCE : STRATEGY_STARTING_BALANCE,
)

const summary = computed(() =>
  computePortfolioSummary(
    activeTrades.value,
    strategyMetricsList.value,
    activeStartingBalance.value,
  ),
)

const activeOpenCount = computed(
  () => activeTrades.value.filter((t) => !t.isSkip && t.status === 'OPEN').length,
)

const allExecutedCount = computed(
  () => filteredAllTrades.value.filter((t) => !t.isSkip).length,
)

const activeExecutedCount = computed(
  () => activeTrades.value.filter((t) => !t.isSkip).length,
)

function selectStrategy(key: StrategyKey) {
  activeStrategyTab.value = key
}

function metricsForTab(key: StrategyKey) {
  return strategyMetricsList.value.find((m) => m.strategy === key)
}

onMounted(() => {
  void loadLiveTrades()
})

onBeforeUnmount(() => {
  stopAutoRefresh()
})
</script>

<template>
  <main class="app-shell">
    <TopBar
      v-model:data-mode="dataMode"
      v-model:auto-refresh="autoRefresh"
      :loading="loading"
      :error="error"
      :updated-at="activePayload.updatedAt"
      :live-executed-count="liveExecutedCount"
      :live-total-rows="livePayload.trades.length"
      @refresh="handleManualRefresh"
      @open-schema="showSchemaModal = true"
    />

    <!-- Sample mode banner -->
    <div v-if="dataMode === 'sample'" class="banner banner-sample" role="status">
      <div class="banner-content">
        <span class="sample-tag">PREVIEW</span>
        <span>
          Viewing <strong>sample 6-tab data</strong> across all 6 strategies ($5,000.00 each /
          $30,000.00 combined), including debit/credit trades, <code>[REALISTIC $5K]</code> &amp;
          <code>[THEORETICAL]</code> tags, and <code>SKIP</code> rows.
        </span>
      </div>
      <button type="button" class="btn btn-sm" @click="dataMode = 'live'">
        Return to Live Sheet
      </button>
    </div>

    <!-- Error banner -->
    <div v-if="error && dataMode === 'live'" class="banner banner-error" role="alert">
      <div class="banner-content">
        <strong>Live API error:</strong> {{ error }}
      </div>
      <div class="banner-actions">
        <button type="button" class="btn btn-sm" @click="dataMode = 'sample'">
          Preview Sample Data
        </button>
        <button type="button" class="btn btn-sm" @click="showSchemaModal = true">
          View 6-Tab Schema
        </button>
        <button type="button" class="btn btn-sm" @click="loadLiveTrades">Retry</button>
      </div>
    </div>

    <!-- Empty live state -->
    <section
      v-if="dataMode === 'live' && !loading && !error && livePayload.trades.length === 0"
      class="empty-live card"
    >
      <div class="empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M4 17l5-5 4 3 7-8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M3 3v18h18" stroke-linecap="round" />
        </svg>
      </div>
      <h2 class="empty-title">6-Tab Google Sheet Connected — Waiting for First Trade</h2>
      <p class="empty-desc">
        Your Apps Script endpoint responded cleanly
        <template v-if="livePayload.updatedAt">
          at <strong class="mono">{{ formatDateTime(livePayload.updatedAt) }}</strong>
        </template>
        with <strong>0 rows</strong> across all 6 strategy tabs. Each strategy begins at
        <strong>$5,000.00</strong> ($30,000.00 combined).
      </p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" @click="dataMode = 'sample'">
          Preview with Sample Data
        </button>
        <button type="button" class="btn" @click="showSchemaModal = true">
          View 6-Tab Schema
        </button>
        <button type="button" class="btn" @click="loadLiveTrades">Check Again</button>
      </div>
    </section>

    <!-- Initial loading state -->
    <section
      v-else-if="dataMode === 'live' && loading && livePayload.trades.length === 0"
      class="loading-card card"
    >
      <div class="loader spin"></div>
      <p>Fetching 6 strategy tabs from Google Sheets...</p>
    </section>

    <!-- Main Dashboard -->
    <template v-else-if="activePayload.trades.length > 0">
      <!-- 6-Strategy Navigation Tabs + All Strategies -->
      <nav class="strategy-tabs card" aria-label="Trading strategy tabs">
        <button
          type="button"
          class="strat-tab"
          :class="{ active: activeStrategyTab === 'all' }"
          @click="activeStrategyTab = 'all'"
        >
          <span class="strat-tab-top">
            <span class="strat-dot all-dot"></span>
            <span class="strat-tab-name">All Strategies</span>
          </span>
          <span class="strat-tab-meta mono">
            {{ formatCurrency(COMBINED_STARTING_BALANCE + strategyMetricsList.reduce((a, s) => a + s.netPnl, 0), 0) }}
            · {{ allExecutedCount }} trades
          </span>
        </button>

        <button
          v-for="def in STRATEGIES"
          :key="def.key"
          type="button"
          class="strat-tab"
          :class="{ active: activeStrategyTab === def.key }"
          :style="
            activeStrategyTab === def.key
              ? { borderColor: `${def.color}88`, backgroundColor: `${def.color}16` }
              : undefined
          "
          @click="activeStrategyTab = def.key"
        >
          <span class="strat-tab-top">
            <span class="strat-dot" :style="{ backgroundColor: def.color }"></span>
            <span class="strat-tab-name">{{ def.label }}</span>
          </span>
          <span class="strat-tab-meta mono">
            <span
              :class="
                (metricsForTab(def.key)?.netPnl ?? 0) > 0
                  ? 'text-pos'
                  : (metricsForTab(def.key)?.netPnl ?? 0) < 0
                    ? 'text-neg'
                    : ''
              "
            >
              {{ formatSignedCurrency(metricsForTab(def.key)?.netPnl ?? 0, 0) }}
            </span>
            · {{ metricsForTab(def.key)?.totalTrades ?? 0 }}t
            <template v-if="(metricsForTab(def.key)?.skippedTrades ?? 0) > 0">
              /{{ metricsForTab(def.key)?.skippedTrades }}s
            </template>
          </span>
        </button>
      </nav>

      <!-- Ledger Prefix Filter Bar -->
      <div class="ledger-bar">
        <span class="filter-label">Ledger Tag:</span>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: ledgerFilter === 'ALL' }"
          @click="ledgerFilter = 'ALL'"
        >
          All Ledgers
          <span class="pill-count mono">{{ ledgerCounts.ALL }}</span>
        </button>
        <button
          type="button"
          class="pill-btn pill-realistic"
          :class="{ active: ledgerFilter === 'REALISTIC_5K' }"
          @click="ledgerFilter = 'REALISTIC_5K'"
        >
          [REALISTIC $5K]
          <span class="pill-count mono">{{ ledgerCounts.REALISTIC_5K }}</span>
        </button>
        <button
          type="button"
          class="pill-btn pill-theoretical"
          :class="{ active: ledgerFilter === 'THEORETICAL' }"
          @click="ledgerFilter = 'THEORETICAL'"
        >
          [THEORETICAL]
          <span class="pill-count mono">{{ ledgerCounts.THEORETICAL }}</span>
        </button>
      </div>

      <!-- Individual Strategy Header Banner -->
      <section v-if="activeStrategyDef && activeStrategyMetrics" class="strat-header card">
        <div class="strat-header-left">
          <div class="strat-header-title">
            <span class="header-dot" :style="{ backgroundColor: activeStrategyDef.color }"></span>
            <h2>{{ activeStrategyDef.label }}</h2>
            <code class="tab-code">{{ activeStrategyDef.key }}</code>
          </div>
          <p class="strat-header-desc">{{ activeStrategyDef.description }}</p>
        </div>
        <div class="strat-header-stats">
          <div class="h-stat">
            <span class="h-label">Starting Capital</span>
            <span class="h-val mono">{{ formatCurrency(STRATEGY_STARTING_BALANCE) }}</span>
          </div>
          <div class="h-stat">
            <span class="h-label">Current Balance</span>
            <span class="h-val mono">{{ formatCurrency(activeStrategyMetrics.currentBalance) }}</span>
          </div>
          <div class="h-stat">
            <span class="h-label">Return</span>
            <span
              class="h-val mono"
              :class="
                activeStrategyMetrics.returnPercent > 0
                  ? 'text-pos'
                  : activeStrategyMetrics.returnPercent < 0
                    ? 'text-neg'
                    : ''
              "
            >
              {{ formatPercent(activeStrategyMetrics.returnPercent, true) }}
            </span>
          </div>
          <div class="h-stat">
            <span class="h-label">Debit / Credit</span>
            <span class="h-val mono">
              <span class="dr-text">{{ activeStrategyMetrics.debitCount }}</span> /
              <span class="text-pos">{{ activeStrategyMetrics.creditCount }}</span>
            </span>
          </div>
        </div>
      </section>

      <KpiStrip :summary="summary" :mode="activeStrategyTab === 'all' ? 'all' : 'strategy'" />

      <EquityCurveChart
        :trades="activeTrades"
        :by-strategy="filteredByStrategy"
        :starting-balance="activeStartingBalance"
        :active-view="activeStrategyTab"
      />

      <!-- Sub-View Tabs -->
      <template v-if="activeStrategyTab === 'all'">
        <nav class="tabs" aria-label="All strategies views">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: allViewSubTab === 'leaderboard' }"
            @click="allViewSubTab = 'leaderboard'"
          >
            6-Strategy Leaderboard
            <span class="tab-count mono">6</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: allViewSubTab === 'blotter' }"
            @click="allViewSubTab = 'blotter'"
          >
            All Contracts Blotter
            <span class="tab-count mono">{{ allExecutedCount }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: allViewSubTab === 'open' }"
            @click="allViewSubTab = 'open'"
          >
            Open Positions
            <span class="tab-count mono" :class="{ warn: activeOpenCount > 0 }">
              {{ activeOpenCount }}
            </span>
          </button>
        </nav>

        <StrategyComparisonView
          v-if="allViewSubTab === 'leaderboard'"
          :metrics="strategyMetricsList"
          @select-strategy="selectStrategy"
        />

        <TradeBlotterTable
          v-else-if="allViewSubTab === 'blotter'"
          :trades="filteredAllTrades"
          :show-strategy="true"
          @select="selectedTrade = $event"
        />

        <OpenPositionsView
          v-else
          :trades="filteredAllTrades"
          :show-strategy="true"
          @select="selectedTrade = $event"
        />
      </template>

      <template v-else>
        <nav class="tabs" aria-label="Strategy detail views">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: singleViewSubTab === 'blotter' }"
            @click="singleViewSubTab = 'blotter'"
          >
            Strategy Trades
            <span class="tab-count mono">{{ activeExecutedCount }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: singleViewSubTab === 'open' }"
            @click="singleViewSubTab = 'open'"
          >
            Open Positions
            <span class="tab-count mono" :class="{ warn: activeOpenCount > 0 }">
              {{ activeOpenCount }}
            </span>
          </button>
        </nav>

        <TradeBlotterTable
          v-if="singleViewSubTab === 'blotter'"
          :trades="activeTrades"
          :show-strategy="false"
          @select="selectedTrade = $event"
        />

        <OpenPositionsView
          v-else
          :trades="activeTrades"
          :show-strategy="false"
          @select="selectedTrade = $event"
        />
      </template>
    </template>

    <TradeDetailModal
      v-if="selectedTrade"
      :trade="selectedTrade"
      @close="selectedTrade = null"
    />

    <SheetSchemaModal
      v-if="showSchemaModal"
      :api-url="apiUrl"
      :updated-at="livePayload.updatedAt"
      :live-total-rows="livePayload.trades.length"
      :last-error="error"
      @close="showSchemaModal = false"
    />
  </main>
</template>

<style scoped>
.banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 16px;
  border-radius: var(--radius-md);
  font-size: 13px;
}

.banner-sample {
  background-color: rgba(245, 158, 11, 0.11);
  border: 1px solid rgba(245, 158, 11, 0.32);
  color: #fde68a;
}

.banner-sample code {
  background-color: rgba(0, 0, 0, 0.25);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.banner-error {
  background-color: rgba(244, 63, 94, 0.12);
  border: 1px solid rgba(244, 63, 94, 0.35);
  color: #fecdd3;
}

.banner-content {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sample-tag {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background-color: rgba(245, 158, 11, 0.25);
  color: #fef3c7;
}

.empty-live {
  padding: 54px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background-color: var(--accent-emerald-soft);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-size: 19px;
  font-weight: 700;
  color: var(--text-primary);
}

.empty-desc {
  max-width: 580px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.6;
}

.empty-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 6px;
}

.strategy-tabs {
  padding: 8px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.strat-tab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 9px 11px;
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--text-secondary);
  text-align: left;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
  min-width: 0;
}

.strat-tab:hover {
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
}

.strat-tab.active {
  background-color: var(--accent-sky-soft);
  border-color: rgba(56, 189, 248, 0.45);
  color: var(--text-primary);
}

.strat-tab-top {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}

.strat-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.all-dot {
  background: linear-gradient(135deg, #38bdf8, #818cf8);
}

.strat-tab-name {
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.strat-tab-meta {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}

.ledger-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-right: 2px;
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.pill-btn:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
}

.pill-btn.active {
  background-color: var(--accent-sky-soft);
  border-color: rgba(56, 189, 248, 0.45);
  color: var(--text-primary);
}

.pill-realistic.active {
  background-color: rgba(16, 185, 129, 0.16);
  border-color: rgba(16, 185, 129, 0.45);
  color: #6ee7b7;
}

.pill-theoretical.active {
  background-color: rgba(167, 139, 250, 0.16);
  border-color: rgba(167, 139, 250, 0.45);
  color: #ddd6fe;
}

.pill-count {
  font-size: 11px;
  color: var(--text-muted);
  background-color: var(--bg-input);
  padding: 0 6px;
  border-radius: var(--radius-pill);
}

.strat-header {
  padding: 15px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.strat-header-title {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.strat-header-title h2 {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
}

.header-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}

.tab-code {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: #7dd3fc;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  padding: 2px 7px;
  border-radius: var(--radius-sm);
}

.strat-header-desc {
  font-size: 12.5px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.strat-header-stats {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.h-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.h-label {
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.h-val {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.dr-text {
  color: #7dd3fc;
}

.tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  border-bottom: 1px solid var(--border-subtle);
  overflow-x: auto;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.tab-btn:hover {
  color: var(--text-primary);
}

.tab-btn.active {
  color: #7dd3fc;
  border-bottom-color: #38bdf8;
}

.tab-count {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface-elevated);
  color: var(--text-secondary);
}

.tab-count.warn {
  background-color: var(--accent-amber-soft);
  color: #fbbf24;
}

.loading-card {
  padding: 60px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
}

.loader {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 3px solid var(--border-strong);
  border-top-color: #38bdf8;
}

@media (max-width: 1180px) {
  .strategy-tabs {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .strategy-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
