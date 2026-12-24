<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { STRATEGY_MAP } from '@/constants/strategies'
import type { OptionTrade } from '@/types/trade'
import {
  formatContractPrice,
  formatCurrency,
  formatDateTime,
  formatEntryPrice,
  formatLedgerTag,
  formatPercent,
  formatSignedCurrency,
} from '@/utils/analytics'

defineProps<{
  trade: OptionTrade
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
            <h2 class="modal-title mono">
              {{ trade.ticker }} · {{ trade.isSkip ? 'SKIP' : trade.contract }}
            </h2>
            <span
              class="badge"
              :class="
                trade.isSkip
                  ? 'badge-skip'
                  : trade.tradeDirection === 'CREDIT'
                    ? 'badge-credit'
                    : 'badge-debit'
              "
            >
              {{ trade.tradeDirection }}
            </span>
            <span
              v-if="trade.ledgerTag !== 'UNTAGGED'"
              class="badge"
              :class="trade.ledgerTag === 'REALISTIC_5K' ? 'badge-realistic' : 'badge-theoretical'"
            >
              {{ formatLedgerTag(trade.ledgerTag) }}
            </span>
          </div>
          <p class="modal-sub">
            {{ formatDateTime(trade.timestamp) }}
            <template v-if="trade.runSlot">
              · Slot <span class="mono">{{ trade.runSlot }}</span>
            </template>
          </p>
        </div>
        <button type="button" class="btn btn-sm" @click="emit('close')">Close</button>
      </div>

      <div class="modal-body">
        <div
          class="pnl-banner"
          :class="{
            pos: !trade.isSkip && (trade.pnl ?? 0) > 0,
            neg: !trade.isSkip && (trade.pnl ?? 0) < 0,
          }"
        >
          <div>
            <div class="banner-label">
              {{ trade.isSkip ? 'Skipped Evaluation' : 'Realized P&L' }}
            </div>
            <div class="banner-value mono">
              <template v-if="trade.isSkip">No Trade Placed</template>
              <template v-else-if="trade.pnl !== null">{{ formatSignedCurrency(trade.pnl) }}</template>
              <template v-else>Open / Pending</template>
            </div>
            <div v-if="!trade.isSkip && trade.pnlSource !== 'none'" class="banner-source">
              {{
                trade.pnlSource === 'logged'
                  ? 'Logged in Google Sheet'
                  : trade.tradeDirection === 'CREDIT'
                    ? 'Calculated: (|entry| − exit) × qty × 100'
                    : 'Calculated: (exit − entry) × qty × 100'
              }}
            </div>
          </div>
          <div class="banner-right">
            <div v-if="!trade.isSkip && trade.pnlPercent !== null" class="banner-pct mono">
              {{ formatPercent(trade.pnlPercent, true) }}
            </div>
            <span
              class="badge"
              :class="
                trade.status === 'OPEN'
                  ? 'badge-open'
                  : trade.status === 'EXPIRED'
                    ? 'badge-expired'
                    : trade.status === 'SKIP'
                      ? 'badge-skip'
                      : 'badge-closed'
              "
            >
              {{ trade.status }}
            </span>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-k">Strategy Tab</span>
            <span class="detail-v strat-line">
              <span
                class="dot"
                :style="{ backgroundColor: STRATEGY_MAP[trade.strategy].color }"
              ></span>
              {{ STRATEGY_MAP[trade.strategy].label }}
              <span class="mono key-sub">({{ trade.strategy }})</span>
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Action / Run Slot</span>
            <span class="detail-v mono">
              {{ trade.action }}<template v-if="trade.runSlot"> · {{ trade.runSlot }}</template>
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Quantity</span>
            <span class="detail-v mono">
              {{ trade.quantity }} {{ trade.quantity === 1 ? 'contract' : 'contracts' }}
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Premium Notional</span>
            <span class="detail-v mono">
              {{ trade.isSkip ? '—' : formatCurrency(trade.notional) }}
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Entry Price</span>
            <span class="detail-v mono">
              {{ trade.isSkip ? '—' : formatEntryPrice(trade.entryPrice) }}
            </span>
          </div>
          <div class="detail-item">
            <span class="detail-k">Exit Price</span>
            <span class="detail-v mono">
              {{ trade.isSkip ? '—' : formatContractPrice(trade.exitPrice) }}
            </span>
          </div>
        </div>

        <div v-if="trade.rawRationale" class="notes-box">
          <div class="notes-label">Gemini Rationale</div>
          <p class="notes-text">{{ trade.rationale || trade.rawRationale }}</p>
        </div>

        <div class="raw-section">
          <button type="button" class="btn btn-sm" @click="showRaw = !showRaw">
            {{ showRaw ? 'Hide' : 'Show' }} Raw 12-Column Sheet Row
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
  font-size: 17px;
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
  font-size: 23px;
  font-weight: 700;
  margin-top: 2px;
}

.banner-source {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 3px;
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
  flex-wrap: wrap;
}

.key-sub {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-muted);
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
