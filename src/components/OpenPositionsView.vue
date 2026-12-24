<script setup lang="ts">
import { computed } from 'vue'
import type { OptionTrade } from '@/types/trade'
import {
  computeDaysToExpiration,
  formatContractPrice,
  formatCurrency,
  formatDate,
  isBuyAction,
} from '@/utils/analytics'

const props = defineProps<{
  trades: OptionTrade[]
  colorMap: Record<string, string>
}>()

const emit = defineEmits<{
  select: [trade: OptionTrade]
}>()

const openPositions = computed(() =>
  props.trades
    .filter((t) => t.status === 'OPEN')
    .sort((a, b) => {
      const da = computeDaysToExpiration(a.expiration) ?? 9999
      const db = computeDaysToExpiration(b.expiration) ?? 9999
      return da - db
    }),
)

const totalOpenNotional = computed(() =>
  openPositions.value.reduce((acc, t) => acc + t.notional, 0),
)

const openCalls = computed(() =>
  openPositions.value.filter((t) => t.optionType === 'CALL').reduce((acc, t) => acc + t.contracts, 0),
)

const openPuts = computed(() =>
  openPositions.value.filter((t) => t.optionType === 'PUT').reduce((acc, t) => acc + t.contracts, 0),
)

function dteLabel(expiration: string): { text: string; tone: 'urgent' | 'warn' | 'normal' | 'past' } {
  const dte = computeDaysToExpiration(expiration)
  if (dte === null) return { text: 'No exp', tone: 'normal' }
  if (dte < 0) return { text: `${Math.abs(dte)}d past`, tone: 'past' }
  if (dte === 0) return { text: '0 DTE (Today)', tone: 'urgent' }
  if (dte <= 3) return { text: `${dte} DTE`, tone: 'urgent' }
  if (dte <= 10) return { text: `${dte} DTE`, tone: 'warn' }
  return { text: `${dte} DTE`, tone: 'normal' }
}
</script>

<template>
  <section class="open-section">
    <div class="summary-strip">
      <div class="mini-stat card">
        <div class="mini-label">Open Contracts</div>
        <div class="mini-val mono">
          {{ openPositions.reduce((acc, t) => acc + t.contracts, 0) }}
          <span class="mini-sub">({{ openPositions.length }} positions)</span>
        </div>
      </div>
      <div class="mini-stat card">
        <div class="mini-label">Open Notional Exposure</div>
        <div class="mini-val mono">{{ formatCurrency(totalOpenNotional) }}</div>
      </div>
      <div class="mini-stat card">
        <div class="mini-label">Call / Put Mix</div>
        <div class="mini-val mono">
          <span class="text-pos">{{ openCalls }}C</span>
          <span class="slash">/</span>
          <span class="text-neg">{{ openPuts }}P</span>
        </div>
      </div>
    </div>

    <div v-if="openPositions.length === 0" class="empty-card card">
      <p>No open option contracts matching the current filter.</p>
    </div>

    <div v-else class="pos-grid">
      <article
        v-for="pos in openPositions"
        :key="pos.id"
        class="pos-card card"
        role="button"
        tabindex="0"
        @click="emit('select', pos)"
        @keydown.enter="emit('select', pos)"
      >
        <div class="pos-top">
          <div class="pos-symbol-wrap">
            <span class="pos-symbol">{{ pos.symbol }}</span>
            <span class="mono pos-strike">
              ${{ Number.isInteger(pos.strike) ? pos.strike : pos.strike.toFixed(2)
              }}{{ pos.optionType === 'CALL' ? 'C' : 'P' }}
            </span>
            <span class="badge" :class="pos.optionType === 'CALL' ? 'badge-call' : 'badge-put'">
              {{ pos.optionType }}
            </span>
          </div>
          <span class="dte-badge mono" :class="`dte-${dteLabel(pos.expiration).tone}`">
            {{ dteLabel(pos.expiration).text }}
          </span>
        </div>

        <div class="pos-meta">
          <span class="badge" :class="isBuyAction(pos.action) ? 'badge-buy' : 'badge-sell'">
            {{ pos.action }}
          </span>
          <span class="strategy-pill">
            <span
              class="strategy-dot"
              :style="{ backgroundColor: colorMap[pos.strategy] ?? '#38bdf8' }"
            ></span>
            {{ pos.strategy }}
          </span>
        </div>

        <div class="pos-stats">
          <div>
            <div class="stat-k">Contracts</div>
            <div class="stat-v mono">{{ pos.contracts }}</div>
          </div>
          <div>
            <div class="stat-k">Entry</div>
            <div class="stat-v mono">{{ formatContractPrice(pos.price) }}</div>
          </div>
          <div>
            <div class="stat-k">Notional</div>
            <div class="stat-v mono">{{ formatCurrency(pos.notional, 0) }}</div>
          </div>
          <div>
            <div class="stat-k">Expiration</div>
            <div class="stat-v mono">{{ formatDate(pos.expiration) }}</div>
          </div>
        </div>

        <p v-if="pos.notes" class="pos-notes">{{ pos.notes }}</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.open-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.mini-stat {
  padding: 13px 16px;
}

.mini-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.mini-val {
  font-size: 20px;
  font-weight: 700;
  margin-top: 4px;
  color: var(--text-primary);
}

.mini-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-secondary);
}

.slash {
  color: var(--text-muted);
  margin: 0 5px;
}

.empty-card {
  padding: 36px 20px;
  text-align: center;
  color: var(--text-muted);
}

.pos-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.pos-card {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.pos-card:hover {
  border-color: var(--border-strong);
  background-color: var(--bg-surface-elevated);
}

.pos-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pos-symbol-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pos-symbol {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
}

.pos-strike {
  font-size: 14px;
  color: var(--text-secondary);
}

.dte-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background-color: var(--bg-input);
  color: var(--text-secondary);
}

.dte-warn {
  background-color: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.35);
  color: #fbbf24;
}

.dte-urgent,
.dte-past {
  background-color: rgba(244, 63, 94, 0.14);
  border-color: rgba(244, 63, 94, 0.35);
  color: #fb7185;
}

.pos-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.strategy-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.strategy-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.pos-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border-subtle);
}

.stat-k {
  font-size: 11px;
  color: var(--text-muted);
}

.stat-v {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-top: 2px;
}

.pos-notes {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (max-width: 860px) {
  .summary-strip {
    grid-template-columns: 1fr;
  }

  .pos-grid {
    grid-template-columns: 1fr;
  }

  .pos-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

