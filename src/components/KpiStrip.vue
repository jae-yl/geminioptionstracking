<script setup lang="ts">
import type { PortfolioSummary } from '@/types/trade'
import {
  formatCurrency,
  formatPercent,
  formatProfitFactor,
  formatSignedCurrency,
} from '@/utils/analytics'

defineProps<{
  summary: PortfolioSummary
  mode: 'all' | 'strategy'
}>()
</script>

<template>
  <section class="kpi-grid" aria-label="Portfolio performance metrics">
    <article class="kpi-card card">
      <div class="kpi-label">{{ mode === 'all' ? 'Combined Equity' : 'Strategy Equity' }}</div>
      <div class="kpi-value mono">{{ formatCurrency(summary.currentBalance) }}</div>
      <div class="kpi-sub">
        <span>vs {{ formatCurrency(summary.startingBalance, 0) }}</span>
        <span class="sep">·</span>
        <span
          class="mono"
          :class="
            summary.returnPercent > 0
              ? 'text-pos'
              : summary.returnPercent < 0
                ? 'text-neg'
                : ''
          "
        >
          {{ formatPercent(summary.returnPercent, true) }}
        </span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Net Realized P&amp;L</div>
      <div
        class="kpi-value mono"
        :class="
          summary.netPnl > 0 ? 'text-pos' : summary.netPnl < 0 ? 'text-neg' : ''
        "
      >
        {{ formatSignedCurrency(summary.netPnl) }}
      </div>
      <div class="kpi-sub">
        <span>{{ summary.closedTrades }} realized</span>
        <span class="sep">·</span>
        <span class="text-neg mono">
          DD {{ summary.maxDrawdown > 0 ? `-${formatCurrency(summary.maxDrawdown, 0)}` : '$0' }}
        </span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Win Rate</div>
      <div class="kpi-value mono">
        {{ summary.winRate !== null ? `${summary.winRate.toFixed(1)}%` : '—' }}
      </div>
      <div class="kpi-sub">
        <span class="text-pos mono">{{ summary.wins }}W</span>
        <span class="sep">/</span>
        <span class="text-neg mono">{{ summary.losses }}L</span>
        <template v-if="summary.breakeven > 0">
          <span class="sep">/</span>
          <span class="mono">{{ summary.breakeven }}BE</span>
        </template>
      </div>
      <div v-if="summary.winRate !== null" class="mini-bar" aria-hidden="true">
        <div class="mini-bar-fill" :style="{ width: `${Math.min(100, summary.winRate)}%` }"></div>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Profit Factor</div>
      <div
        class="kpi-value mono"
        :class="
          summary.profitFactor !== null && summary.profitFactor >= 1
            ? 'text-pos'
            : summary.profitFactor !== null
              ? 'text-neg'
              : ''
        "
      >
        {{ formatProfitFactor(summary.profitFactor) }}
      </div>
      <div class="kpi-sub">
        <span class="text-pos mono">+{{ formatCurrency(summary.grossProfit, 0) }}</span>
        <span class="sep">/</span>
        <span class="text-neg mono">-{{ formatCurrency(summary.grossLoss, 0) }}</span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Executed Trades</div>
      <div class="kpi-value mono">{{ summary.totalTrades }}</div>
      <div class="kpi-sub">
        <span>{{ summary.totalContracts }} cts</span>
        <span class="sep">·</span>
        <span class="open-text">{{ summary.openTrades }} open</span>
        <template v-if="summary.skippedTrades > 0">
          <span class="sep">·</span>
          <span class="skip-text">{{ summary.skippedTrades }} skip</span>
        </template>
      </div>
    </article>

    <article v-if="mode === 'all'" class="kpi-card card">
      <div class="kpi-label">Leading Strategy</div>
      <div class="kpi-value kpi-value-text">
        <template v-if="summary.topStrategy">
          <span
            class="strategy-dot"
            :style="{ backgroundColor: summary.topStrategy.color }"
          ></span>
          <span class="truncate">{{ summary.topStrategy.label }}</span>
        </template>
        <span v-else>—</span>
      </div>
      <div class="kpi-sub">
        <template v-if="summary.topStrategy">
          <span
            class="mono"
            :class="summary.topStrategy.netPnl >= 0 ? 'text-pos' : 'text-neg'"
          >
            {{ formatSignedCurrency(summary.topStrategy.netPnl) }}
          </span>
          <span class="sep">·</span>
          <span>
            {{
              summary.topStrategy.winRate !== null
                ? `${summary.topStrategy.winRate.toFixed(0)}% WR`
                : 'No closed'
            }}
          </span>
        </template>
        <span v-else>No realized trades yet</span>
      </div>
    </article>

    <article v-else class="kpi-card card">
      <div class="kpi-label">Avg P&amp;L / Trade</div>
      <div
        class="kpi-value mono"
        :class="
          (summary.avgPnl ?? 0) > 0
            ? 'text-pos'
            : (summary.avgPnl ?? 0) < 0
              ? 'text-neg'
              : ''
        "
      >
        {{ summary.avgPnl !== null ? formatSignedCurrency(summary.avgPnl) : '—' }}
      </div>
      <div class="kpi-sub">
        <span>Best</span>
        <span class="mono text-pos">
          {{ summary.bestTrade !== null ? formatSignedCurrency(summary.bestTrade, 0) : '—' }}
        </span>
        <span class="sep">·</span>
        <span>Worst</span>
        <span class="mono text-neg">
          {{ summary.worstTrade !== null ? formatSignedCurrency(summary.worstTrade, 0) : '—' }}
        </span>
      </div>
    </article>
  </section>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.kpi-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.kpi-value {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.2;
}

.kpi-value-text {
  font-size: 16px;
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 25px;
}

.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.strategy-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.kpi-sub {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.sep {
  color: var(--text-muted);
}

.open-text {
  color: #fbbf24;
}

.skip-text {
  color: var(--text-muted);
}

.mini-bar {
  height: 4px;
  border-radius: var(--radius-pill);
  background-color: rgba(244, 63, 94, 0.25);
  overflow: hidden;
  margin-top: 2px;
}

.mini-bar-fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: linear-gradient(90deg, #10b981, #34d399);
}

@media (max-width: 1240px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kpi-value {
    font-size: 18px;
  }
}
</style>
