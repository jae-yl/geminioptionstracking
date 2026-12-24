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
import { SAMPLE_TRADES_RESPONSE } from '@/data/sampleTrades'
import { fetchTrades } from '@/services/tradesApi'
import type { OptionTrade } from '@/types/trade'
import {
  computePortfolioSummary,
  computeStrategyMetrics,
  formatDateTime,
  getStrategyColorMap,
} from '@/utils/analytics'
import { normalizeTrades } from '@/utils/normalizeTrades'

const apiUrl = import.meta.env.VITE_TRADES_API_URL ?? ''

const dataMode = ref<'live' | 'sample'>('live')
const activeTab = ref<'blotter' | 'strategies' | 'open'>('blotter')
const selectedStrategy = ref<string>('ALL')
const autoRefresh = ref(false)

const loading = ref(false)
const error = ref<string | null>(null)
const liveTrades = ref<OptionTrade[]>([])
const liveUpdatedAt = ref('')

const selectedTrade = ref<OptionTrade | null>(null)
const showSchemaModal = ref(false)

let refreshTimer: number | null = null

async function loadLiveTrades() {
  loading.value = true
  error.value = null
  try {
    const res = await fetchTrades()
    liveTrades.value = normalizeTrades(res.trades)
    liveUpdatedAt.value = res.updatedAt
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

watch(dataMode, () => {
  selectedStrategy.value = 'ALL'
})

const sampleTrades = computed<OptionTrade[]>(() => normalizeTrades(SAMPLE_TRADES_RESPONSE.trades))

const activeTrades = computed<OptionTrade[]>(() =>
  dataMode.value === 'live' ? liveTrades.value : sampleTrades.value,
)

const displayUpdatedAt = computed(() =>
  dataMode.value === 'live' ? liveUpdatedAt.value : SAMPLE_TRADES_RESPONSE.updatedAt,
)

const strategyList = computed(() => {
  const counts = new Map<string, number>()
  for (const t of activeTrades.value) {
    counts.set(t.strategy, (counts.get(t.strategy) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const colorMap = computed(() =>
  getStrategyColorMap(strategyList.value.map((s) => s.name)),
)

const filteredTrades = computed<OptionTrade[]>(() => {
  if (selectedStrategy.value === 'ALL') return activeTrades.value
  return activeTrades.value.filter((t) => t.strategy === selectedStrategy.value)
})

const allStrategyMetrics = computed(() =>
  computeStrategyMetrics(activeTrades.value, colorMap.value),
)

const filteredStrategyMetrics = computed(() =>
  computeStrategyMetrics(filteredTrades.value, colorMap.value),
)

const summary = computed(() =>
  computePortfolioSummary(filteredTrades.value, filteredStrategyMetrics.value),
)

const openCount = computed(() => filteredTrades.value.filter((t) => t.status === 'OPEN').length)

function handleInspectStrategy(strategy: string) {
  selectedStrategy.value = strategy
  activeTab.value = 'blotter'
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
      :updated-at="displayUpdatedAt"
      :live-count="liveTrades.length"
      @refresh="handleManualRefresh"
      @open-schema="showSchemaModal = true"
    />

    <!-- Sample mode banner -->
    <div v-if="dataMode === 'sample'" class="banner banner-sample" role="status">
      <div class="banner-content">
        <span class="sample-tag">PREVIEW</span>
        <span>
          Viewing <strong>18 sample paper option trades</strong> across 4 strategies so you can
          preview charts and strategy comparisons. Switch to <strong>Live Sheet</strong> to see your
          Google Sheets data.
        </span>
      </div>
      <button type="button" class="btn btn-sm" @click="dataMode = 'live'">
        Return to Live Sheet
      </button>
    </div>

    <!-- Error banner -->
    <div v-if="error && dataMode === 'live'" class="banner banner-error" role="alert">
      <div class="banner-content">
        <strong>Unable to load live trades:</strong> {{ error }}
      </div>
      <button type="button" class="btn btn-sm" @click="loadLiveTrades">Retry</button>
    </div>

    <!-- Empty live state -->
    <section
      v-if="dataMode === 'live' && !loading && !error && liveTrades.length === 0"
      class="empty-live card"
    >
      <div class="empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M4 17l5-5 4 3 7-8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M3 3v18h18" stroke-linecap="round" />
        </svg>
      </div>
      <h2 class="empty-title">Live Google Sheet Connected — Waiting for First Trade</h2>
      <p class="empty-desc">
        Your Apps Script endpoint responded cleanly
        <template v-if="liveUpdatedAt">
          at <strong class="mono">{{ formatDateTime(liveUpdatedAt) }}</strong>
        </template>
        with <strong>0 trades</strong>. Once your Gemini agent logs paper options executions to the
        sheet, they will appear here automatically.
      </p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" @click="dataMode = 'sample'">
          Preview with Sample Data
        </button>
        <button type="button" class="btn" @click="showSchemaModal = true">
          View Google Sheet Columns
        </button>
        <button type="button" class="btn" @click="loadLiveTrades">Check Again</button>
      </div>
    </section>

    <!-- Main Dashboard -->
    <template v-else-if="activeTrades.length > 0">
      <!-- Strategy filter bar -->
      <div class="strategy-bar">
        <span class="filter-label">Strategy:</span>
        <button
          type="button"
          class="pill-btn"
          :class="{ active: selectedStrategy === 'ALL' }"
          @click="selectedStrategy = 'ALL'"
        >
          All Strategies
          <span class="pill-count mono">{{ activeTrades.length }}</span>
        </button>
        <button
          v-for="s in strategyList"
          :key="s.name"
          type="button"
          class="pill-btn"
          :class="{ active: selectedStrategy === s.name }"
          @click="selectedStrategy = s.name"
        >
          <span class="pill-dot" :style="{ backgroundColor: colorMap[s.name] ?? '#38bdf8' }"></span>
          {{ s.name }}
          <span class="pill-count mono">{{ s.count }}</span>
        </button>
      </div>

      <KpiStrip :summary="summary" />

      <EquityCurveChart
        :trades="filteredTrades"
        :color-map="colorMap"
        :selected-strategy="selectedStrategy"
      />

      <!-- View Tabs -->
      <nav class="tabs" aria-label="Dashboard views">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'blotter' }"
          @click="activeTab = 'blotter'"
        >
          Contracts Blotter
          <span class="tab-count mono">{{ filteredTrades.length }}</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'strategies' }"
          @click="activeTab = 'strategies'"
        >
          Strategy Comparison
          <span class="tab-count mono">{{ allStrategyMetrics.length }}</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'open' }"
          @click="activeTab = 'open'"
        >
          Open Positions
          <span class="tab-count mono" :class="{ warn: openCount > 0 }">{{ openCount }}</span>
        </button>
      </nav>

      <TradeBlotterTable
        v-if="activeTab === 'blotter'"
        :trades="filteredTrades"
        :color-map="colorMap"
        @select="selectedTrade = $event"
      />

      <StrategyComparisonView
        v-else-if="activeTab === 'strategies'"
        :metrics="allStrategyMetrics"
        @filter-strategy="handleInspectStrategy"
      />

      <OpenPositionsView
        v-else
        :trades="filteredTrades"
        :color-map="colorMap"
        @select="selectedTrade = $event"
      />
    </template>

    <!-- Initial Loading Skeleton -->
    <section v-else-if="loading" class="loading-card card">
      <div class="loader spin"></div>
      <p>Fetching option trades from Google Sheets...</p>
    </section>

    <TradeDetailModal
      v-if="selectedTrade"
      :trade="selectedTrade"
      :strategy-color="colorMap[selectedTrade.strategy] ?? '#38bdf8'"
      @close="selectedTrade = null"
    />

    <SheetSchemaModal
      v-if="showSchemaModal"
      :api-url="apiUrl"
      :updated-at="liveUpdatedAt"
      :live-count="liveTrades.length"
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

.strategy-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 12px;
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
  font-size: 12.5px;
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

.pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.pill-count {
  font-size: 11px;
  color: var(--text-muted);
  background-color: var(--bg-input);
  padding: 0 6px;
  border-radius: var(--radius-pill);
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
</style>
