<script setup lang="ts">
import type { StrategyMetrics } from '@/types/trade'
import {
  formatCurrency,
  formatPercent,
  formatProfitFactor,
  formatSignedCurrency,
} from '@/utils/analytics'

defineProps<{
  metrics: StrategyMetrics
}>()
</script>

<template>
  <section class="kpi-grid" aria-label="Isolated strategy account metrics">
    <article class="kpi-card card">
      <div class="kpi-label">Account Equity</div>
      <div class="kpi-value mono">{{ formatCurrency(metrics.currentEquity) }}</div>
      <div class="kpi-sub">
        <span>vs {{ formatCurrency(metrics.startingBalance) }}</span>
        <span class="sep">·</span>
        <span
          class="mono"
          :class="
            metrics.returnPercent > 0
              ? 'text-pos'
              : metrics.returnPercent < 0
                ? 'text-neg'
                : ''
          "
        >
          {{ formatPercent(metrics.returnPercent, true) }}
        </span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Cash Remaining</div>
      <div class="kpi-value mono">{{ formatCurrency(metrics.cashRemaining) }}</div>
      <div class="kpi-sub">
        <span>Open notional</span>
        <span class="mono">{{ formatCurrency(metrics.openCapitalDeployed, 0) }}</span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Realized P&amp;L</div>
      <div
        class="kpi-value mono"
        :class="metrics.netPnl > 0 ? 'text-pos' : metrics.netPnl < 0 ? 'text-neg' : ''"
      >
        {{ formatSignedCurrency(metrics.netPnl) }}
      </div>
      <div class="kpi-sub">
        <span
          class="mono"
          :class="
            metrics.returnPercent > 0
              ? 'text-pos'
              : metrics.returnPercent < 0
                ? 'text-neg'
                : ''
          "
        >
          {{ formatPercent(metrics.returnPercent, true) }}
        </span>
        <span class="sep">·</span>
        <span class="text-neg mono">
          DD {{ metrics.maxDrawdown > 0 ? `-${formatCurrency(metrics.maxDrawdown, 0)}` : '$0' }}
        </span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Win Rate</div>
      <div class="kpi-value mono">
        {{ metrics.winRate !== null ? `${metrics.winRate.toFixed(1)}%` : '—' }}
      </div>
      <div class="kpi-sub">
        <span class="text-pos mono">{{ metrics.wins }}W</span>
        <span class="sep">/</span>
        <span class="text-neg mono">{{ metrics.losses }}L</span>
        <template v-if="metrics.breakeven > 0">
          <span class="sep">/</span>
          <span class="mono">{{ metrics.breakeven }}BE</span>
        </template>
      </div>
      <div v-if="metrics.winRate !== null" class="mini-bar" aria-hidden="true">
        <div class="mini-bar-fill" :style="{ width: `${Math.min(100, metrics.winRate)}%` }"></div>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Open / Closed</div>
      <div class="kpi-value mono">
        <span class="open-text">{{ metrics.openTrades }}</span>
        <span class="slash">/</span>
        <span>{{ metrics.closedTrades }}</span>
      </div>
      <div class="kpi-sub">
        <span>{{ metrics.totalContracts }} cts</span>
        <span class="sep">·</span>
        <span class="skip-text">{{ metrics.skippedTrades }} skipped</span>
      </div>
    </article>

    <article class="kpi-card card">
      <div class="kpi-label">Profit Factor</div>
      <div
        class="kpi-value mono"
        :class="
          metrics.profitFactor !== null && metrics.profitFactor >= 1
            ? 'text-pos'
            : metrics.profitFactor !== null
              ? 'text-neg'
              : ''
        "
      >
        {{ formatProfitFactor(metrics.profitFactor) }}
      </div>
      <div class="kpi-sub">
        <span>Avg</span>
        <span
          class="mono"
          :class="
            (metrics.avgPnl ?? 0) > 0
              ? 'text-pos'
              : (metrics.avgPnl ?? 0) < 0
                ? 'text-neg'
                : ''
          "
        >
          {{ metrics.avgPnl !== null ? formatSignedCurrency(metrics.avgPnl, 0) : '—' }}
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

.slash {
  color: var(--text-muted);
  margin: 0 4px;
  font-weight: 400;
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
