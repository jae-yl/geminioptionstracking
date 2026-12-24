<script setup lang="ts">
import { computed, ref } from 'vue'
import { STRATEGY_STARTING_BALANCE, type StrategyKey } from '@/constants/strategies'
import type { StrategyMetrics } from '@/types/trade'
import {
  formatCurrency,
  formatPercent,
  formatProfitFactor,
  formatSignedCurrency,
} from '@/utils/analytics'

const props = defineProps<{
  metrics: StrategyMetrics[]
}>()

const emit = defineEmits<{
  selectStrategy: [strategy: StrategyKey]
}>()

type StrategySortKey =
  | 'netPnl'
  | 'winRate'
  | 'profitFactor'
  | 'expectancy'
  | 'totalTrades'

const sortBy = ref<StrategySortKey>('netPnl')

const sortedMetrics = computed(() => {
  return [...props.metrics].sort((a, b) => {
    switch (sortBy.value) {
      case 'netPnl':
        return b.netPnl - a.netPnl
      case 'winRate':
        return (b.winRate ?? -1) - (a.winRate ?? -1)
      case 'profitFactor': {
        const pa = b.profitFactor === Infinity ? 1e9 : (b.profitFactor ?? -1)
        const pb = a.profitFactor === Infinity ? 1e9 : (a.profitFactor ?? -1)
        return pa - pb
      }
      case 'expectancy':
        return (b.expectancy ?? -Infinity) - (a.expectancy ?? -Infinity)
      case 'totalTrades':
        return b.totalTrades - a.totalTrades
    }
  })
})

const maxAbsPnl = computed(() => {
  let m = 100
  for (const s of sortedMetrics.value) {
    const abs = Math.abs(s.netPnl)
    if (abs > m) m = abs
  }
  return m
})

const BAR_HEIGHT = 40
const SVG_W = 780
const LABEL_W = 200
const RIGHT_PAD = 120
const PLOT_W = SVG_W - LABEL_W - RIGHT_PAD
const ZERO_X = LABEL_W + PLOT_W / 2

const svgHeight = computed(() => Math.max(120, sortedMetrics.value.length * BAR_HEIGHT + 36))

function barRect(netPnl: number): { x: number; width: number } {
  if (netPnl === 0) return { x: ZERO_X - 1, width: 2 }
  const halfPlot = PLOT_W / 2 - 6
  const width = Math.max(3, (Math.abs(netPnl) / maxAbsPnl.value) * halfPlot)
  if (netPnl > 0) return { x: ZERO_X, width }
  return { x: ZERO_X - width, width }
}
</script>

<template>
  <section class="strategy-view">
    <!-- Visual Diverging Net P&L Comparison Chart -->
    <div class="card panel-pad">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Net P&amp;L Across All 6 Strategies</h2>
          <p class="panel-subtitle">
            Each strategy starts with {{ formatCurrency(STRATEGY_STARTING_BALANCE) }} simulated
            capital (SKIP rows excluded)
          </p>
        </div>
        <div class="sort-wrap">
          <label for="strategy-sort" class="sort-label">Rank by</label>
          <select id="strategy-sort" v-model="sortBy" class="sort-select">
            <option value="netPnl">Net P&amp;L</option>
            <option value="winRate">Win Rate</option>
            <option value="profitFactor">Profit Factor</option>
            <option value="expectancy">Expectancy</option>
            <option value="totalTrades">Executed Trades</option>
          </select>
        </div>
      </div>

      <svg
        :viewBox="`0 0 ${SVG_W} ${svgHeight}`"
        class="bar-svg"
        role="img"
        aria-label="Net P&L comparison bar chart for 6 strategies"
      >
        <line
          :x1="ZERO_X"
          :x2="ZERO_X"
          y1="14"
          :y2="svgHeight - 20"
          stroke="#475569"
          stroke-width="1.2"
          stroke-dasharray="4 4"
        />
        <text :x="ZERO_X" :y="svgHeight - 4" text-anchor="middle" fill="#64748b" font-size="11">
          $0
        </text>
        <g
          v-for="(s, idx) in sortedMetrics"
          :key="s.strategy"
          :transform="`translate(0, ${18 + idx * BAR_HEIGHT})`"
          class="bar-row"
          @click="emit('selectStrategy', s.strategy)"
        >
          <circle :cx="14" :cy="14" r="5" :fill="s.color" />
          <text :x="28" :y="18" fill="#e2e8f0" font-size="12.5" font-weight="600">
            {{ s.label }}
          </text>
          <rect
            :x="LABEL_W"
            y="5"
            :width="PLOT_W"
            height="18"
            rx="4"
            fill="rgba(30, 41, 59, 0.4)"
          />
          <rect
            :x="barRect(s.netPnl).x"
            y="5"
            :width="barRect(s.netPnl).width"
            height="18"
            rx="4"
            :fill="s.netPnl > 0 ? '#10b981' : s.netPnl < 0 ? '#f43f5e' : '#475569'"
          />
          <text
            :x="SVG_W - 10"
            y="18"
            text-anchor="end"
            :fill="s.netPnl > 0 ? '#34d399' : s.netPnl < 0 ? '#fb7185' : '#94a3b8'"
            font-size="12.5"
            font-weight="600"
            class="mono"
          >
            {{ formatSignedCurrency(s.netPnl) }}
          </text>
        </g>
      </svg>
    </div>

    <!-- Leaderboard Table -->
    <div class="card leaderboard-card">
      <div class="leaderboard-head">
        <h3 class="panel-title">6-Strategy Leaderboard</h3>
        <span class="head-note">
          Simulated starting capital: {{ formatCurrency(STRATEGY_STARTING_BALANCE) }} per tab
        </span>
      </div>
      <div class="table-scroll">
        <table class="strat-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Strategy Tab</th>
              <th class="num">Equity Balance</th>
              <th class="num">Net P&amp;L</th>
              <th class="num">Executed / Skip</th>
              <th class="num">Win Rate</th>
              <th class="num">Profit Factor</th>
              <th class="num">Expectancy</th>
              <th class="num">Max DD</th>
              <th class="num">DR / CR</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, idx) in sortedMetrics" :key="s.strategy">
              <td class="rank mono">#{{ idx + 1 }}</td>
              <td>
                <div class="strat-name">
                  <span class="dot" :style="{ backgroundColor: s.color }"></span>
                  <span class="name-text">{{ s.label }}</span>
                </div>
                <div class="strat-sub mono">{{ s.strategy }}</div>
              </td>
              <td class="num">
                <div class="mono bold">{{ formatCurrency(s.currentBalance) }}</div>
                <div
                  class="sub mono"
                  :class="
                    s.returnPercent > 0 ? 'text-pos' : s.returnPercent < 0 ? 'text-neg' : ''
                  "
                >
                  {{ formatPercent(s.returnPercent, true) }}
                </div>
              </td>
              <td
                class="num mono bold"
                :class="s.netPnl > 0 ? 'text-pos' : s.netPnl < 0 ? 'text-neg' : ''"
              >
                {{ formatSignedCurrency(s.netPnl) }}
              </td>
              <td class="num mono">
                <div>{{ s.totalTrades }} ({{ s.closedTrades }}C / {{ s.openTrades }}O)</div>
                <div class="sub">{{ s.skippedTrades }} skipped</div>
              </td>
              <td class="num">
                <div class="mono wr-val">
                  {{ s.winRate !== null ? `${s.winRate.toFixed(1)}%` : '—' }}
                </div>
                <div v-if="s.winRate !== null" class="wr-bar">
                  <div class="wr-fill" :style="{ width: `${Math.min(100, s.winRate)}%` }"></div>
                </div>
                <div class="sub mono">{{ s.wins }}W / {{ s.losses }}L</div>
              </td>
              <td class="num mono">{{ formatProfitFactor(s.profitFactor) }}</td>
              <td
                class="num mono"
                :class="
                  (s.expectancy ?? 0) > 0
                    ? 'text-pos'
                    : (s.expectancy ?? 0) < 0
                      ? 'text-neg'
                      : ''
                "
              >
                {{ s.expectancy !== null ? formatSignedCurrency(s.expectancy) : '—' }}
              </td>
              <td class="num mono text-neg">
                {{ s.maxDrawdown > 0 ? `-${formatCurrency(s.maxDrawdown, 0)}` : '$0' }}
              </td>
              <td class="num mono">
                <span class="dr-text">{{ s.debitCount }} DR</span>
                <span class="muted"> / </span>
                <span class="text-pos">{{ s.creditCount }} CR</span>
              </td>
              <td class="num">
                <button
                  type="button"
                  class="btn btn-sm"
                  @click="emit('selectStrategy', s.strategy)"
                >
                  Open Tab
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.strategy-view {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-pad {
  padding: 16px 18px;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.panel-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.sort-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.sort-select {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 5px 10px;
  font-size: 12px;
  color: var(--text-primary);
}

.bar-svg {
  width: 100%;
  height: auto;
  display: block;
}

.bar-row {
  cursor: pointer;
}

.leaderboard-card {
  overflow: hidden;
}

.leaderboard-head {
  padding: 14px 18px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.head-note {
  font-size: 12px;
  color: var(--text-muted);
}

.strat-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 1040px;
}

.strat-table th {
  padding: 10px 14px;
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  background-color: rgba(12, 18, 27, 0.65);
  border-bottom: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.strat-table th.num,
.strat-table td.num {
  text-align: right;
}

.strat-table td {
  padding: 12px 14px;
  border-bottom: 1px solid rgba(31, 42, 60, 0.65);
  vertical-align: middle;
  font-size: 13px;
}

.strat-table tbody tr:last-child td {
  border-bottom: none;
}

.rank {
  color: var(--text-muted);
  font-weight: 600;
}

.strat-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.name-text {
  font-weight: 600;
  color: var(--text-primary);
}

.strat-sub,
.sub {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

.wr-val {
  font-weight: 600;
}

.wr-bar {
  width: 68px;
  height: 4px;
  background-color: rgba(244, 63, 94, 0.25);
  border-radius: var(--radius-pill);
  margin: 4px 0 2px auto;
  overflow: hidden;
}

.wr-fill {
  height: 100%;
  background-color: #10b981;
}

.bold {
  font-weight: 700;
}

.dr-text {
  color: #7dd3fc;
}

.muted {
  color: var(--text-muted);
}
</style>
