<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { OptionTrade } from '@/types/trade'
import {
  formatContractPrice,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPercent,
  formatSignedCurrency,
  isBuyAction,
} from '@/utils/analytics'
import { formatContractLabel } from '@/utils/normalizeTrades'

defineProps<{
  trade: OptionTrade
  strategyColor: string
}>()

const emit = defineEmits<{
  close: []
}>()

const showRaw = ref(false)

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="modal-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
    <div class="modal-panel">
      <div class="modal-header">
        <div>
          <div class="title-row">
            <h2 class="modal-title mono">{{ formatContractLabel(trade) }}</h2>
            <span class="badge" :class="trade.optionType === 'CALL' ? 'badge-call' : 'badge-put'">
              {{ trade.optionType }}
            </span>
            <span class="badge" :class="isBuyAction(trade.action) ? 'badge-buy' : 'badge-sell'">
              {{ trade.action }}
            </span>
          </div>
          <p class="modal-sub">
            ID: <span class="mono">{{ trade.id }}</span> · Executed {{ formatDateTime(trade.timestamp) }}
          </p>
        </div>
        <button type="button" class="btn btn-sm" @click="emit('close')">Close</button>
      </div>

      <div class="modal-body">
        <div class="pnl-banner" :class="{ pos: (trade.pnl ?? 0) > 0, neg: (trade.pnl ?? 0) < 0 }">
          <div>
            <div class="banner-label">Realized P&amp;L</div>
            <div class="banner-value mono">
              {{ trade.pnl !== null ? formatSignedCurrency(trade.pnl) : 'Open / Pending' }}
            </div>
          </div>
          <div class="banner-right">
            <div v-if="trade.pnlPercent !== null" class="banner-pct mono">
              {{ formatPercent(trade.pnlPercent, true) }}
            </div>
            <span class="badge" :class="trade.status === 'OPEN' ? 'badge-open' : trade.status === 'EXPIRED' ? 'badge-expired' : 'badge-closed'">
              {{ trade.status }}
            </span>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-k">Strategy</span>
            <span class="detail-v strat-line">
              <span class="dot" :style="{ backgroundColor: strategyColor }"></span>
              {{ trade.strategy }}
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Contracts</span>
            <span class="detail-v mono">{{ trade.contracts }} ({{ trade.contracts * 100 }} shares)</span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Strike Price</span>
            <span class="detail-v mono">{{ formatCurrency(trade.strike) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Expiration</span>
            <span class="detail-v mono">{{ formatDate(trade.expiration) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Entry Fill Price</span>
            <span class="detail-v mono">{{ formatContractPrice(trade.price) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Exit Fill Price</span>
            <span class="detail-v mono">
              {{ trade.exitPrice !== null ? formatContractPrice(trade.exitPrice) : '—' }}
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Notional Premium</span>
            <span class="detail-v mono">{{ formatCurrency(trade.notional) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Fees / Commission</span>
            <span class="detail-v mono">{{ formatCurrency(trade.fees) }}</span>
          </div>
        </div>

        <div v-if="trade.notes" class="notes-box">
          <div class="notes-label">Gemini Rationale / Notes</div>
          <p class="notes-text">{{ trade.notes }}</p>
        </div>

        <div class="raw-section">
          <button type="button" class="btn btn-sm" @click="showRaw = !showRaw">
            {{ showRaw ? 'Hide' : 'Show' }} Raw Google Sheet Row
          </button>
          <pre v-if="showRaw" class="raw-pre mono">{{ JSON.stringify(trade.raw, null, 2) }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.modal-sub {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.pnl-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
}

.pnl-banner.pos {
  background-color: rgba(16, 185, 129, 0.1);
  border-color: rgba(16, 185, 129, 0.3);
}

.pnl-banner.neg {
  background-color: rgba(244, 63, 94, 0.1);
  border-color: rgba(244, 63, 94, 0.3);
}

.banner-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
}

.banner-value {
  font-size: 24px;
  font-weight: 700;
  margin-top: 2px;
}

.pnl-banner.pos .banner-value,
.pnl-banner.pos .banner-pct {
  color: #34d399;
}

.pnl-banner.neg .banner-value,
.pnl-banner.neg .banner-pct {
  color: #fb7185;
}

.banner-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.banner-pct {
  font-size: 15px;
  font-weight: 600;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.detail-item {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.detail-k {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.detail-v {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.strat-line {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.notes-box {
  background-color: rgba(56, 189, 248, 0.07);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: var(--radius-md);
  padding: 12px 14px;
}

.notes-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #7dd3fc;
  margin-bottom: 5px;
}

.notes-text {
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-primary);
}

.raw-section {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.raw-pre {
  width: 100%;
  background-color: #06090e;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 12px;
  font-size: 11.5px;
  color: #93c5fd;
  overflow-x: auto;
  max-height: 260px;
}

@media (max-width: 560px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>

