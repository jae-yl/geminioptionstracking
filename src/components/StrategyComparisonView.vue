<script setup lang="ts">
import { computed, ref } from 'vue'
import { STRATEGY_STARTING_BALANCE, type StrategyKey } from '@/constants/strategies'
import type { OverviewHighlights, StrategyMetrics } from '@/types/trade'
import {
  formatCurrency,
  formatPercent,
  formatProfitFactor,
  formatSignedCurrency,
} from '@/utils/analytics'

const props = defineProps<{
  metrics: StrategyMetrics[]
  highlights: OverviewHighlights
}>()

const emit = defineEmits<{
  selectStrategy: [strategy: StrategyKey]
}>()

type StrategySortKey =
  | 'netPnl'
  | 'currentEquity'
  | 'winRate'
  | 'profitFactor'
  | 'expectancy'
  | 'totalTrades'

const sortBy = ref<StrategySortKey>('netPnl')

const sortedMetrics = computed(() => {
  return [...props.metrics].sort((a, b) => {
    switch (sortBy.value) {
      case 'netPnl':
        return b.netPnl - a.netPnl || b.openTrades - a.openTrades
      case 'currentEquity':
        return b.currentEquity - a.currentEquity
      case 'winRate':
        return (b.winRate ?? -1) - (a.winRate ?? -1) || b.netPnl - a.netPnl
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

const BAR_HEIGHT = 38
const SVG_W = 800
const LABEL_W = 220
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
    <!-- Comparative Highlights (strictly isolated accounts, no pooled balance) -->
    <div class="highlights-grid">
      <article class="hl-card card">
        <div class="hl-label">Top Performing Account</div>
        <div class="hl-value">
          <template v-if="highlights.bestStrategy">
            <span class="dot" :style="{ backgroundColor: highlights.bestStrategy.color }"></span>
            <span class="truncate">{{ highlights.bestStrategy.shortLabel }}</span>
          </template>
          <span v-else class="text-muted">No closed trades</span>
        </div>
        <div class="hl-sub mono">
          <template v-if="highlights.bestStrategy">
            <span :class="highlights.bestStrategy.netPnl >= 0 ? 'text-pos' : 'text-neg'">
              {{ formatSignedCurrency(highlights.bestStrategy.netPnl) }}
            </span>
            <span class="muted"> · {{ formatPercent(highlights.bestStrategy.returnPercent, true) }}</span>
          </template>
          <span v-else>Awaiting first realized close</span>
        </div>
      </article>

      <article class="hl-card card">
        <div class="hl-label">Highest Win Rate</div>
        <div class="hl-value">
          <template v-if="highlights.highestWinRateStrategy">
            <span
              class="dot"
              :style="{ backgroundColor: highlights.highestWinRateStrategy.color }"
            ></span>
            <span class="truncate">{{ highlights.highestWinRateStrategy.shortLabel }}</span>
          </template>
          <span v-else class="text-muted">—</span>
        </div>
        <div class="hl-sub mono">
          <template v-if="highlights.highestWinRateStrategy?.winRate !== null && highlights.highestWinRateStrategy">
            <span>{{ highlights.highestWinRateStrategy.winRate.toFixed(1) }}%</span>
            <span class="muted">
              · {{ highlights.highestWinRateStrategy.wins }}W / {{ highlights.highestWinRateStrategy.losses }}L
            </span>
          </template>
          <span v-else>Requires decided trades</span>
        </div>
      </article>

      <article class="hl-card card">
        <div class="hl-label">Active Accounts</div>
        <div class="hl-value mono">
          {{ highlights.activeStrategiesCount }} / {{ highlights.totalStrategiesCount }}
        </div>
        <div class="hl-sub">
          <span class="open-text mono">{{ highlights.totalOpenPositions }} open</span>
          <span class="muted"> · {{ highlights.totalExecutedTrades }} exec · {{ highlights.totalSkippedRuns }} skip</span>
        </div>
      </article>

      <article class="hl-card card">
        <div class="hl-label">Account Model</div>
        <div class="hl-value mono">{{ formatCurrency(STRATEGY_STARTING_BALANCE) }}</div>
        <div class="hl-sub">Per strategy · 9 isolated MCP ledgers</div>
      </article>
    </div>

    <!-- 9 Independent Account Cards Grid -->
    <div class="accounts-grid">
      <article
        v-for="s in sortedMetrics"
        :key="s.strategy"
        class="account-card card"
        :style="{ borderTopColor: s.color }"
        role="button"
        tabindex="0"
        @click="emit('selectStrategy', s.strategy)"
        @keydown.enter="emit('selectStrategy', s.strategy)"
      >
        <div class="ac-head">
          <div class="ac-title-wrap">
            <span class="dot" :style="{ backgroundColor: s.color }"></span>
            <div>
              <div class="ac-name">{{ s.label }}</div>
              <div class="ac-key mono">{{ s.strategy }}</div>
            </div>
          </div>
          <span
            class="ac-ret mono"
            :class="
              s.returnPercent > 0 ? 'text-pos' : s.returnPercent < 0 ? 'text-neg' : 'text-muted'
            "
          >
            {{ formatPercent(s.returnPercent, true) }}
          </span>
        </div>

        <div class="ac-stats">
          <div>
            <div class="ac-k">Equity</div>
            <div class="ac-v mono">{{ formatCurrency(s.currentEquity) }}</div>
          </div>
          <div>
            <div class="ac-k">Cash Left</div>
            <div class="ac-v mono">{{ formatCurrency(s.cashRemaining) }}</div>
          </div>
          <div>
            <div class="ac-k">Realized P&amp;L</div>
            <div
              class="ac-v mono"
              :class="s.netPnl > 0 ? 'text-pos' : s.netPnl < 0 ? 'text-neg' : 'text-muted'"
            >
              {{ formatSignedCurrency(s.netPnl) }}
            </div>
          </div>
          <div>
            <div class="ac-k">Win Rate</div>
            <div class="ac-v mono">
              {{ s.winRate !== null ? `${s.winRate.toFixed(0)}%` : '—' }}
            </div>
          </div>
        </div>

        <div class="ac-foot mono">
          <span :class="{ 'open-text': s.openTrades > 0 }">{{ s.openTrades }} open</span>
          <span class="muted">·</span>
          <span>{{ s.closedTrades }} closed</span>
          <span class="muted">·</span>
          <span class="muted">{{ s.skippedTrades }} skip</span>
        </div>
      </article>
    </div>

    <!-- Visual Diverging Realized P&L Comparison Chart -->
    <div class="card panel-pad">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Realized P&amp;L Comparison (9 Independent $5,000 Accounts)</h2>
          <p class="panel-subtitle">
            Click any strategy row to open its isolated account tab (SKIP rows excluded)
          </p>
        </div>
        <div class="sort-wrap">
          <label for="strategy-sort" class="sort-label">Rank by</label>
          <select id="strategy-sort" v-model="sortBy" class="sort-select">
            <option value="netPnl">Realized P&amp;L</option>
            <option value="currentEquity">Account Equity</option>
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
        aria-label="Realized P&L comparison bar chart for 9 strategies"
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
            {{ s.shortLabel }}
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
        <h3 class="panel-title">9-Strategy Leaderboard</h3>
        <span class="head-note">
          Each row is an isolated {{ formatCurrency(STRATEGY_STARTING_BALANCE) }} account
        </span>
      </div>
      <div class="table-scroll">
        <table class="strat-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Strategy Tab</th>
              <th class="num">Equity</th>
              <th class="num">Cash Left</th>
              <th class="num">Realized P&amp;L</th>
              <th class="num">Open / Closed / Skip</th>
              <th class="num">Win Rate</th>
              <th class="num">Profit Factor</th>
              <th class="num">Expectancy</th>
              <th class="num">Max DD</th>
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
                <div class="mono bold">{{ formatCurrency(s.currentEquity) }}</div>
                <div
                  class="sub mono"
                  :class="
                    s.returnPercent > 0 ? 'text-pos' : s.returnPercent < 0 ? 'text-neg' : ''
                  "
                >
                  {{ formatPercent(s.returnPercent, true) }}
                </div>
              </td>
              <td class="num mono">{{ formatCurrency(s.cashRemaining) }}</td>
              <td
                class="num mono bold"
                :class="s.netPnl > 0 ? 'text-pos' : s.netPnl < 0 ? 'text-neg' : ''"
              >
                {{ formatSignedCurrency(s.netPnl) }}
              </td>
              <td class="num mono">
                <div>
                  <span :class="{ 'open-text': s.openTrades > 0 }">{{ s.openTrades }}O</span>
                  <span class="muted"> / </span>
                  <span>{{ s.closedTrades }}C</span>
                </div>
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
  gap: 16px;
}

.highlights-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.hl-card {
  padding: 13px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hl-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.hl-value {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hl-sub {
  font-size: 12px;
  color: var(--text-secondary);
}

.accounts-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.account-card {
  padding: 14px 16px;
  border-top: 3px solid var(--border-strong);
  display: flex;
  flex-direction: column;
  gap: 12px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.12s ease;
}

.account-card:hover {
  background-color: var(--bg-surface-elevated);
  border-right-color: var(--border-strong);
  border-bottom-color: var(--border-strong);
  border-left-color: var(--border-strong);
  transform: translateY(-1px);
}

.ac-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ac-title-wrap {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.ac-name {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
}

.ac-key {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 1px;
}

.ac-ret {
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.ac-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
}

.ac-k {
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.ac-v {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  margin-top: 1px;
}

.ac-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-secondary);
  padding-top: 6px;
  border-top: 1px dashed var(--border-subtle);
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
  min-width: 1060px;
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

.open-text {
  color: #fbbf24;
}

.muted {
  color: var(--text-muted);
}

@media (max-width: 1140px) {
  .highlights-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .accounts-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .highlights-grid,
  .accounts-grid {
    grid-template-columns: 1fr;
  }
}
</style>
