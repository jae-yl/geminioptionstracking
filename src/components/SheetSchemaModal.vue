<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { STRATEGIES, STRATEGY_STARTING_BALANCE } from '@/constants/strategies'
import { formatCurrency, formatDateTime } from '@/utils/analytics'
import { getSheetHeaderTsv, RECOMMENDED_SHEET_COLUMNS } from '@/utils/normalizeTrades'

defineProps<{
  apiUrl: string
  updatedAt: string
  liveTotalRows: number
  lastError: string | null
}>()

const emit = defineEmits<{
  close: []
}>()

const copied = ref(false)

async function copyHeaders() {
  const tsv = getSheetHeaderTsv()
  try {
    await navigator.clipboard.writeText(tsv)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    copied.value = false
  }
}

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
    <div class="modal-panel modal-panel-wide">
      <div class="modal-header">
        <div>
          <h2 class="modal-title">9-Strategy Google Sheets Schema &amp; Apps Script API</h2>
          <p class="modal-sub">
            Each of the 9 strategy tabs is an isolated
            <strong>{{ formatCurrency(STRATEGY_STARTING_BALANCE) }}</strong> account sharing the
            exact same 12-column header row.
          </p>
        </div>
        <button type="button" class="btn btn-sm" @click="emit('close')">Close</button>
      </div>

      <div class="modal-body">
        <div class="endpoint-card">
          <div class="endpoint-row">
            <span class="endpoint-label">Configured Endpoint (<code>VITE_TRADES_API_URL</code>)</span>
            <span class="endpoint-status" :class="{ err: !!lastError }">
              {{
                lastError
                  ? `Error: ${lastError}`
                  : `OK · ${liveTotalRows} rows · ${formatDateTime(updatedAt)}`
              }}
            </span>
          </div>
          <div class="endpoint-url mono">{{ apiUrl || 'Not configured' }}</div>
          <div class="endpoint-hint">
            Supports default fetch (all 9 tabs) or optional <code>?strategy=&lt;exact_tab_name&gt;</code>
            filter.
          </div>
        </div>

        <div>
          <div class="section-label">9 Strategy Sheet Tabs (<code>byStrategy</code> keys)</div>
          <div class="tabs-grid">
            <div v-for="s in STRATEGIES" :key="s.key" class="tab-card">
              <div class="tab-card-top">
                <span class="dot" :style="{ backgroundColor: s.color }"></span>
                <strong>{{ s.label }}</strong>
              </div>
              <code class="tab-key">{{ s.key }}</code>
              <span class="tab-cap mono">
                Isolated {{ formatCurrency(STRATEGY_STARTING_BALANCE) }} account
              </span>
            </div>
          </div>
        </div>

        <div class="ledger-notes">
          <span class="badge badge-realistic">[REALISTIC $5K]</span>
          <span class="badge badge-theoretical">[THEORETICAL]</span>
          <span class="ledger-desc">
            Prefix <code>rationale</code> to badge &amp; filter ledger types. Use
            <code>action = SKIP</code> and <code>quantity = 0</code> to log skipped runs without
            affecting trade counts, win rate, or P&amp;L.
          </span>
        </div>

        <div class="copy-bar">
          <span class="copy-hint">
            Copy the exact 12-column header row (TSV) to paste into cell <strong>A1</strong> of
            each strategy tab:
          </span>
          <button type="button" class="btn btn-sm btn-primary" @click="copyHeaders">
            {{ copied ? 'Copied 12-Column Header!' : 'Copy Header Row (TSV)' }}
          </button>
        </div>

        <div class="table-scroll">
          <table class="schema-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Column</th>
                <th>Type</th>
                <th>Required</th>
                <th>Example</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(col, idx) in RECOMMENDED_SHEET_COLUMNS" :key="col.name">
                <td class="mono muted">{{ idx + 1 }}</td>
                <td class="mono col-name">{{ col.name }}</td>
                <td class="mono col-type">{{ col.type }}</td>
                <td>
                  <span class="badge" :class="col.required ? 'badge-credit' : 'badge-closed'">
                    {{ col.required ? 'Required' : 'Optional' }}
                  </span>
                </td>
                <td class="mono col-ex">{{ col.example }}</td>
                <td class="col-desc">{{ col.description }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.modal-sub {
  font-size: 12.5px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.modal-sub code,
.section-label code,
.ledger-desc code,
.endpoint-hint code {
  background-color: var(--bg-input);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: #93c5fd;
}

.endpoint-card {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.endpoint-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.endpoint-label {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.endpoint-label code {
  color: #7dd3fc;
  font-family: var(--font-mono);
}

.endpoint-status {
  font-size: 11.5px;
  font-weight: 600;
  color: #34d399;
}

.endpoint-status.err {
  color: #fb7185;
}

.endpoint-url {
  font-size: 11.5px;
  color: var(--text-primary);
  word-break: break-all;
}

.endpoint-hint {
  font-size: 11.5px;
  color: var(--text-muted);
}

.section-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.tabs-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.tab-card {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tab-card-top {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: var(--text-primary);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tab-key {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: #7dd3fc;
}

.tab-cap {
  font-size: 10.5px;
  color: var(--text-muted);
}

.ledger-notes {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 12px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.ledger-desc {
  font-size: 12px;
  color: var(--text-secondary);
  flex: 1;
  min-width: 240px;
}

.copy-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.copy-hint {
  font-size: 12.5px;
  color: var(--text-secondary);
}

.schema-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 740px;
}

.schema-table th {
  text-align: left;
  padding: 9px 12px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  background-color: rgba(12, 18, 27, 0.65);
  border-bottom: 1px solid var(--border-subtle);
}

.schema-table td {
  padding: 9px 12px;
  border-bottom: 1px solid rgba(31, 42, 60, 0.6);
  font-size: 12.5px;
  vertical-align: top;
}

.schema-table tbody tr:last-child td {
  border-bottom: none;
}

.col-name {
  font-weight: 700;
  color: #7dd3fc;
  white-space: nowrap;
}

.col-type {
  font-size: 11.5px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.col-ex {
  font-size: 11.5px;
  color: var(--text-primary);
}

.col-desc {
  color: var(--text-secondary);
}

.muted {
  color: var(--text-muted);
}

@media (max-width: 700px) {
  .tabs-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
