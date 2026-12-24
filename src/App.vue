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
  STRATEGIES,
  STRATEGY_KEYS,
  STRATEGY_MAP,
  STRATEGY_STARTING_BALANCE,
  type StrategyKey,
} from '@/constants/strategies'
import { SAMPLE_TRADES_RESPONSE } from '@/data/sampleTrades'
import { fetchTrades } from '@/services/tradesApi'
import type { LedgerTag, NormalizedTradesPayload, OptionTrade } from '@/types/trade'
import {
  computeOverviewHighlights,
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
const activeTab = ref<'overview' | StrategyKey>('overview')
const overviewSubTab = ref<'comparison' | 'activity' | 'open'>('comparison')
const singleSubTab = ref<'blotter' | 'open'>('blotter')
const ledgerFilter = ref<'ALL' | LedgerTag>('ALL')
const autoRefresh = ref(false)

const loading = ref(false)
const error = ref<string | null>(null)
const livePayload = ref<NormalizedTradesPayload>({
  updatedAt: '',
  strategies: [...STRATEGY_KEYS],
  count: 0,
  byStrategy: createEmptyByStrategy(),
  allRows: [],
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
    error.value = err instanceof Error ? err.message : 'Failed to fetch strategy tabs'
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

watch(activeTab, () => {
  singleSubTab.value = 'blotter'
})

const samplePayload = computed<NormalizedTradesPayload>(() =>
  normalizeTradesResponse(SAMPLE_TRADES_RESPONSE),
)

const activePayload = computed<NormalizedTradesPayload>(() =>
  dataMode.value === 'live' ? livePayload.value : samplePayload.value,
)

const liveExecutedCount = computed(
  () => livePayload.value.allRows.filter((t) => !t.isSkip).length,
)

const ledgerCounts = computed(() => {
  const rows = activePayload.value.allRows
  return {
    ALL: rows.length,
    REALISTIC_5K: rows.filter((t) => t.ledgerTag === 'REALISTIC_5K').length,
    THEORETICAL: rows.filter((t) => t.ledgerTag === 'THEORETICAL').length,
  }
})

const filteredByStrategy = computed<Record<StrategyKey, OptionTrade[]>>(() =>
  filterByStrategyLedger(activePayload.value.byStrategy, ledgerFilter.value),
)

const filteredAllRows = computed<OptionTrade[]>(() => [
  ...filteredByStrategy.value.momentum_call,
  ...filteredByStrategy.value.covered_call,
  ...filteredByStrategy.value.cash_secured_put,
  ...filteredByStrategy.value.vertical_spread,
  ...filteredByStrategy.value.protective_collar,
  ...filteredByStrategy.value.iron_condor,
  ...filteredByStrategy.value.pmcc,
  ...filteredByStrategy.value.calendar_spread,
  ...filteredByStrategy.value.long_strangle,
])

const strategyMetricsList = computed(() => computeStrategyMetrics(filteredByStrategy.value))
const overviewHighlights = computed(() => computeOverviewHighlights(strategyMetricsList.value))

const activeStrategyDef = computed(() =>
  activeTab.value === 'overview' ? null : STRATEGY_MAP[activeTab.value],
)

const activeStrategyMetrics = computed(() => {
  if (activeTab.value === 'overview') return null
  return strategyMetricsList.value.find((m) => m.strategy === activeTab.value) ?? null
})

const activeRows = computed<OptionTrade[]>(() => {
  if (activeTab.value === 'overview') return filteredAllRows.value
  return filteredByStrategy.value[activeTab.value]
})

const activeOpenCount = computed(
  () => activeRows.value.filter((t) => !t.isSkip && t.status === 'OPEN').length,
)

const activeExecutedCount = computed(
  () => activeRows.value.filter((t) => !t.isSkip).length,
)

function selectStrategy(key: StrategyKey) {
  activeTab.value = key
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
      :live-total-rows="livePayload.allRows.length"
      @refresh="handleManualRefresh"
      @open-schema="showSchemaModal = true"
    />

    <!-- Sample mode banner -->
    <div v-if="dataMode === 'sample'" class="banner banner-sample" role="status">
      <div class="banner-content">
        <span class="sample-tag">PREVIEW</span>
        <span>
          Viewing <strong>sample 9-strategy data</strong> (9 independent $5,000.00 accounts),
          including debit/credit trades, <code>[REALISTIC $5K]</code> &amp;
          <code>[THEORETICAL]</code> tags, <code>HOLD</code> opens, and <code>SKIP</code> rows.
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
          View 9-Tab Schema
        </button>
        <button type="button" class="btn btn-sm" @click="loadLiveTrades">Retry</button>
      </div>
    </div>

    <!-- Initial loading state -->
    <section
      v-if="dataMode === 'live' && loading && livePayload.allRows.length === 0"
      class="loading-card card"
    >
      <div class="loader spin"></div>
      <p>Fetching 9 strategy tabs from Google Sheets...</p>
    </section>

    <!-- Main Dashboard (renders all 9 strategy tabs cleanly even when some/all are empty) -->
    <template v-else-if="!error || dataMode === 'sample' || livePayload.allRows.length > 0">
      <!-- Responsive 10-Item Strategy Navigation (Overview + 9 isolated accounts) -->
      <nav class="strategy-tabs card" aria-label="9 strategy tabs">
        <button
          type="button"
          class="strat-tab"
          :class="{ active: activeTab === 'overview' }"
          @click="activeTab = 'overview'"
        >
          <span class="strat-tab-top">
            <span class="strat-dot all-dot"></span>
            <span class="strat-tab-name">Compare All 9</span>
          </span>
          <span class="strat-tab-meta mono">
            {{ overviewHighlights.activeStrategiesCount }}/9 active ·
            {{ overviewHighlights.totalOpenPositions }} open
          </span>
        </button>

        <button
          v-for="def in STRATEGIES"
          :key="def.key"
          type="button"
          class="strat-tab"
          :class="{ active: activeTab === def.key }"
          :style="
            activeTab === def.key
              ? { borderColor: `${def.color}88`, backgroundColor: `${def.color}16` }
              : undefined
          "
          @click="activeTab = def.key"
        >
          <span class="strat-tab-top">
            <span class="strat-dot" :style="{ backgroundColor: def.color }"></span>
            <span class="strat-tab-name">{{ def.shortLabel }}</span>
          </span>
          <span class="strat-tab-meta mono">
            <template v-if="(metricsForTab(def.key)?.totalTrades ?? 0) === 0 && (metricsForTab(def.key)?.skippedTrades ?? 0) === 0">
              <span>{{ formatCurrency(STRATEGY_STARTING_BALANCE, 0) }} · empty</span>
            </template>
            <template v-else>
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
            </template>
          </span>
        </button>
      </nav>

      <!-- Empty live overview hint if all 9 tabs have 0 rows -->
      <section
        v-if="dataMode === 'live' && !loading && livePayload.allRows.length === 0 && activeTab === 'overview'"
        class="empty-live card"
      >
        <h2 class="empty-title">9-Strategy Google Sheet Connected — Waiting for First Row</h2>
        <p class="empty-desc">
          Your Apps Script endpoint responded cleanly
          <template v-if="livePayload.updatedAt">
            at <strong class="mono">{{ formatDateTime(livePayload.updatedAt) }}</strong>
          </template>
          with <strong>0 rows</strong> across all 9 strategy tabs. Each account starts independently
          at <strong>{{ formatCurrency(STRATEGY_STARTING_BALANCE) }}</strong>.
        </p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" @click="dataMode = 'sample'">
            Preview with Sample Data
          </button>
          <button type="button" class="btn" @click="showSchemaModal = true">
            View 9-Tab Schema
          </button>
          <button type="button" class="btn" @click="loadLiveTrades">Check Again</button>
        </div>
      </section>

      <template v-else>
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

        <!-- OVERVIEW: Side-by-side 9 isolated $5,000 accounts -->
        <template v-if="activeTab === 'overview'">
          <nav class="tabs" aria-label="Overview views">
            <button
              type="button"
              class="tab-btn"
              :class="{ active: overviewSubTab === 'comparison' }"
              @click="overviewSubTab = 'comparison'"
            >
              9-Account Comparison
              <span class="tab-count mono">9</span>
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: overviewSubTab === 'activity' }"
              @click="overviewSubTab = 'activity'"
            >
              All Activity Log
              <span class="tab-count mono">{{ activeExecutedCount }}</span>
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: overviewSubTab === 'open' }"
              @click="overviewSubTab = 'open'"
            >
              All Open Positions
              <span class="tab-count mono" :class="{ warn: activeOpenCount > 0 }">
                {{ activeOpenCount }}
              </span>
            </button>
          </nav>

          <template v-if="overviewSubTab === 'comparison'">
            <StrategyComparisonView
              :metrics="strategyMetricsList"
              :highlights="overviewHighlights"
              @select-strategy="selectStrategy"
            />
            <EquityCurveChart
              :by-strategy="filteredByStrategy"
              active-view="overview"
            />
          </template>

          <TradeBlotterTable
            v-else-if="overviewSubTab === 'activity'"
            :trades="filteredAllRows"
            :show-strategy="true"
            @select="selectedTrade = $event"
          />

          <OpenPositionsView
            v-else
            :trades="filteredAllRows"
            :show-strategy="true"
            @select="selectedTrade = $event"
          />
        </template>

        <!-- SINGLE STRATEGY TAB: Isolated $5,000.00 account -->
        <template v-else-if="activeStrategyDef && activeStrategyMetrics">
          <section class="strat-header card">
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
                <span class="h-label">Isolated Start</span>
                <span class="h-val mono">{{ formatCurrency(STRATEGY_STARTING_BALANCE) }}</span>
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

          <KpiStrip :metrics="activeStrategyMetrics" />

          <EquityCurveChart
            :by-strategy="filteredByStrategy"
            :active-view="activeStrategyDef.key"
          />

          <nav class="tabs" aria-label="Strategy detail views">
            <button
              type="button"
              class="tab-btn"
              :class="{ active: singleSubTab === 'blotter' }"
              @click="singleSubTab = 'blotter'"
            >
              Trade &amp; Run Log
              <span class="tab-count mono">{{ activeRows.length }}</span>
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: singleSubTab === 'open' }"
              @click="singleSubTab = 'open'"
            >
              Open Positions
              <span class="tab-count mono" :class="{ warn: activeOpenCount > 0 }">
                {{ activeOpenCount }}
              </span>
            </button>
          </nav>

          <TradeBlotterTable
            v-if="singleSubTab === 'blotter'"
            :trades="activeRows"
            :show-strategy="false"
            :empty-message="`No activity logged yet for ${activeStrategyDef.label} ($5,000.00 starting balance).`"
            @select="selectedTrade = $event"
          />

          <OpenPositionsView
            v-else
            :trades="activeRows"
            :show-strategy="false"
            @select="selectedTrade = $event"
          />
        </template>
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
      :live-total-rows="livePayload.allRows.length"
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
  padding: 46px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.empty-title {
  font-size: 18px;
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

/* 10 items (Compare All 9 + 9 strategy tabs) => clean 5x2 grid on desktop */
.strategy-tabs {
  padding: 8px;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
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
  background: linear-gradient(135deg, #38bdf8, #e879f9);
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

@media (max-width: 1100px) {
  .strategy-tabs {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .strategy-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
