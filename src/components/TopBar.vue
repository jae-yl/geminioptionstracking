<script setup lang="ts">
import { computed } from 'vue'
import { formatRelativeTime } from '@/utils/analytics'

const props = defineProps<{
  dataMode: 'live' | 'sample'
  loading: boolean
  error: string | null
  updatedAt: string
  liveExecutedCount: number
  liveTotalRows: number
  autoRefresh: boolean
}>()

const emit = defineEmits<{
  'update:dataMode': [mode: 'live' | 'sample']
  'update:autoRefresh': [enabled: boolean]
  refresh: []
  openSchema: []
}>()

const statusKind = computed<'loading' | 'error' | 'connected'>(() => {
  if (props.loading) return 'loading'
  if (props.error) return 'error'
  return 'connected'
})

const statusText = computed(() => {
  if (props.loading) return 'Syncing 6 tabs...'
  if (props.error) return 'API error'
  if (props.dataMode === 'sample') return 'Sample preview active'
  const skipped = Math.max(0, props.liveTotalRows - props.liveExecutedCount)
  if (skipped > 0) {
    return `Live • ${props.liveExecutedCount} trades (${skipped} skip)`
  }
  return `Live • ${props.liveExecutedCount} ${props.liveExecutedCount === 1 ? 'trade' : 'trades'}`
})
</script>

<template>
  <header class="topbar card">
    <div class="topbar-brand">
      <div class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
          <path
            d="M4 17l5-5 4 3 7-8"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="20" cy="7" r="2" fill="currentColor" />
        </svg>
      </div>
      <div>
        <h1 class="brand-title">Gemini Options Tracker</h1>
        <p class="brand-subtitle">6-Strategy Paper Trading Dashboard · $5,000 / Strategy ($30,000 Combined)</p>
      </div>
    </div>

    <div class="topbar-controls">
      <div class="status-pill" :class="`status-${statusKind}`" :title="error || updatedAt">
        <span class="status-dot" :class="{ spin: loading }"></span>
        <span>{{ statusText }}</span>
        <span v-if="!loading && !error && updatedAt && dataMode === 'live'" class="status-meta">
          · {{ formatRelativeTime(updatedAt) }}
        </span>
      </div>

      <div class="segmented" role="group" aria-label="Data source">
        <button
          type="button"
          class="segmented-btn"
          :class="{ active: dataMode === 'live' }"
          @click="emit('update:dataMode', 'live')"
        >
          Live Sheet
        </button>
        <button
          type="button"
          class="segmented-btn"
          :class="{ active: dataMode === 'sample', 'active-sample': dataMode === 'sample' }"
          @click="emit('update:dataMode', 'sample')"
        >
          Sample Preview
        </button>
      </div>

      <button
        type="button"
        class="btn btn-sm"
        :class="{ 'btn-active': autoRefresh }"
        :title="autoRefresh ? 'Auto-refreshing every 60s' : 'Enable 60s auto-refresh'"
        @click="emit('update:autoRefresh', !autoRefresh)"
      >
        <span class="auto-dot" :class="{ on: autoRefresh }"></span>
        Auto 60s
      </button>

      <button type="button" class="btn btn-sm" @click="emit('openSchema')">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M9 4v16" />
        </svg>
        Sheet Schema
      </button>

      <button
        type="button"
        class="btn btn-sm btn-primary"
        :disabled="loading"
        @click="emit('refresh')"
      >
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          :class="{ spin: loading }"
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" stroke-linecap="round" />
          <path d="M21 3v6h-6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        Refresh
      </button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.22), rgba(99, 102, 241, 0.25));
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  flex-shrink: 0;
}

.brand-title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.2;
}

.brand-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.topbar-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 500;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: #10b981;
  flex-shrink: 0;
}

.status-loading .status-dot {
  background-color: transparent;
  border: 2px solid #f59e0b;
  border-top-color: transparent;
  width: 10px;
  height: 10px;
}

.status-error {
  border-color: rgba(244, 63, 94, 0.35);
  color: #fda4af;
}

.status-error .status-dot {
  background-color: #f43f5e;
}

.status-meta {
  color: var(--text-muted);
}

.segmented {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--radius-md);
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
}

.segmented-btn {
  padding: 4px 10px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  border-radius: 7px;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.segmented-btn:hover {
  color: var(--text-primary);
}

.segmented-btn.active {
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

.segmented-btn.active-sample {
  background-color: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.auto-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--text-muted);
}

.auto-dot.on {
  background-color: #38bdf8;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.7);
}
</style>
