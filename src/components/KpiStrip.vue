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
}>()
</script>

<template>
  <section class="kpi-grid" aria-label="Portfolio performance metrics">
    <article class="kpi-card card">
      <div class="kpi-label">Net Realized P&amp;L</div>
      <div
        class="kpi-value mono"
        :class="
          summary.netPnl > 0 ? 'text-pos' : summary.netPnl < 0 ? 'text-neg' : 'text-primary'
        "
      >
        {{ formatSignedCurrency(summary.netPnl) }}
      </div>
      <div class="kpi-sub">
        <span>ROI</span>
        <span
          class="mono"
          :class="
            (summary.roiPercent ?? 0) > 0
              ? 'text-pos'
              : (summary.roiPercent ?? 0) < 0
                ? 'text-neg'
                : ''
          "
        >
          {{ formatPercent(summary.roiPercent, true) }}
        </span>
        <span class="sep">·</span>
        <span>{{ summary.closedTrades }} realized</span>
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
      <div class="kpi-label">Contracts Traded</div>
      <div class="kpi-value mono">{{ summary.totalContracts }}</div>
      <div class="kpi-sub">
        <span>{{ summary.totalTrades }} trades</span>
        <span class="sep">·</span>
        <span class="open-text">{{ summary.openTrades }} open</span>
      </div>
    </article>

    <article class="kpi-card card">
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

    <article class="kpi-card card">
      <div class="kpi-label">Leading Strategy</div>
      <div class="kpi-value kpi-value-text">
        <template v-if="summary.topStrategy">
          <span
            class="strategy-dot"
            :style="{ backgroundColor: summary.topStrategy.color }"
          ></span>
          <span class="truncate">{{ summary.topStrategy.strategy }}</span>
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
  font-size: 22px;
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
  min-height: 26px;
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

@media (max-width: 1200px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kpi-value {
    font-size: 19px;
  }
}
</style>

