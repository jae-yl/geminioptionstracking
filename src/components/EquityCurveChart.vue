<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EquityPoint, OptionTrade } from '@/types/trade'
import {
  computeEquityCurve,
  computeStrategyEquityCurves,
  formatShortDate,
  formatSignedCurrency,
} from '@/utils/analytics'

const props = defineProps<{
  trades: OptionTrade[]
  colorMap: Record<string, string>
  selectedStrategy: string
}>()

const chartMode = ref<'total' | 'strategies'>('total')
const hoveredIndex = ref<number | null>(null)
const hoveredStrategyKey = ref<string | null>(null)

const WIDTH = 800
const HEIGHT = 260
const PAD = { top: 20, right: 24, bottom: 34, left: 72 }
const INNER_W = WIDTH - PAD.left - PAD.right
const INNER_H = HEIGHT - PAD.top - PAD.bottom

const totalCurve = computed<EquityPoint[]>(() => computeEquityCurve(props.trades))

const strategyCurves = computed(() => {
  const raw = computeStrategyEquityCurves(props.trades)
  return Object.entries(raw)
    .map(([strategy, points]) => ({
      strategy,
      color: props.colorMap[strategy] ?? '#38bdf8',
      points,
      finalPnl: points[points.length - 1]?.cumulativePnl ?? 0,
    }))
    .sort((a, b) => b.finalPnl - a.finalPnl)
})

const canCompareStrategies = computed(() => strategyCurves.value.length >= 2)
const activeMode = computed<'total' | 'strategies'>(() => {
  if (props.selectedStrategy !== 'ALL' || !canCompareStrategies.value) return 'total'
  return chartMode.value
})

const allTimestamps = computed<number[]>(() => {
  const times = totalCurve.value.map((p) => {
    const ms = new Date(p.timestamp).getTime()
    return Number.isNaN(ms) ? 0 : ms
  })
  return times
})

const domain = computed(() => {
  let minY = 0
  let maxY = 0
  if (activeMode.value === 'total') {
    for (const p of totalCurve.value) {
      if (p.cumulativePnl < minY) minY = p.cumulativePnl
      if (p.cumulativePnl > maxY) maxY = p.cumulativePnl
    }
  } else {
    for (const s of strategyCurves.value) {
      for (const p of s.points) {
        if (p.cumulativePnl < minY) minY = p.cumulativePnl
        if (p.cumulativePnl > maxY) maxY = p.cumulativePnl
      }
    }
  }
  if (minY === maxY) {
    minY = -100
    maxY = 100
  } else {
    const pad = (maxY - minY) * 0.14
    minY = minY < 0 ? minY - pad : Math.min(0, minY)
    maxY = maxY > 0 ? maxY + pad : Math.max(0, maxY)
  }

  const times = allTimestamps.value
  const minT = times.length > 0 ? Math.min(...times) : 0
  const maxT = times.length > 0 ? Math.max(...times) : 1

  return { minY, maxY, minT, maxT }
})

function scaleXByIndex(idx: number, total: number): number {
  if (total <= 1) return PAD.left + INNER_W / 2
  return PAD.left + (idx / (total - 1)) * INNER_W
}

function scaleXByTime(timestamp: string, fallbackIdx: number, total: number): number {
  const { minT, maxT } = domain.value
  const ms = new Date(timestamp).getTime()
  if (Number.isNaN(ms) || maxT <= minT) return scaleXByIndex(fallbackIdx, total)
  return PAD.left + ((ms - minT) / (maxT - minT)) * INNER_W
}

function scaleY(val: number): number {
  const { minY, maxY } = domain.value
  const ratio = (val - minY) / (maxY - minY || 1)
  return PAD.top + INNER_H - ratio * INNER_H
}

const zeroY = computed(() => scaleY(0))

const yTicks = computed(() => {
  const { minY, maxY } = domain.value
  const count = 4
  const ticks: { y: number; value: number; label: string }[] = []
  for (let i = 0; i <= count; i++) {
    const val = minY + ((maxY - minY) * i) / count
    ticks.push({
      y: scaleY(val),
      value: val,
      label: formatSignedCurrency(val, 0),
    })
  }
  return ticks
})

const totalCoords = computed(() => {
  const pts = totalCurve.value
  if (pts.length === 0) return []
  return pts.map((p, i) => ({
    x: scaleXByIndex(i, pts.length),
    y: scaleY(p.cumulativePnl),
    point: p,
  }))
})

const totalLinePath = computed(() => {
  const coords = totalCoords.value
  if (coords.length === 0) return ''
  return coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')
})

const totalAreaPath = computed(() => {
  const coords = totalCoords.value
  const first = coords[0]
  const last = coords[coords.length - 1]
  if (!first || !last) return ''
  const base = zeroY.value
  return `${totalLinePath.value} L ${last.x.toFixed(1)} ${base.toFixed(1)} L ${first.x.toFixed(1)} ${base.toFixed(1)} Z`
})

const totalStrokeColor = computed(() => {
  const last = totalCurve.value[totalCurve.value.length - 1]
  if (!last) return '#38bdf8'
  return last.cumulativePnl >= 0 ? '#10b981' : '#f43f5e'
})

const strategyPaths = computed(() =>
  strategyCurves.value.map((s) => {
    const coords = s.points.map((p, idx) => ({
      x: scaleXByTime(p.timestamp, idx, s.points.length),
      y: scaleY(p.cumulativePnl),
      point: p,
    }))
    const startX = PAD.left
    const dParts = [`M ${startX.toFixed(1)} ${zeroY.value.toFixed(1)}`]
    for (const c of coords) {
      dParts.push(`L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    }
    return {
      ...s,
      coords,
      path: dParts.join(' '),
    }
  }),
)

const xLabels = computed(() => {
  if (activeMode.value === 'total') {
    const coords = totalCoords.value
    if (coords.length === 0) return []
    const step = Math.max(1, Math.ceil(coords.length / 6))
    const labels: { x: number; label: string }[] = []
    coords.forEach((c, idx) => {
      if (idx === 0 || idx === coords.length - 1 || idx % step === 0) {
        labels.push({ x: c.x, label: c.point.dateLabel })
      }
    })
    return labels
  }
  const { minT, maxT } = domain.value
  if (maxT <= minT) return []
  const labels: { x: number; label: string }[] = []
  const count = 4
  for (let i = 0; i <= count; i++) {
    const ms = minT + ((maxT - minT) * i) / count
    labels.push({
      x: PAD.left + (i / count) * INNER_W,
      label: formatShortDate(new Date(ms).toISOString()),
    })
  }
  return labels
})

const activeHoverCoord = computed(() => {
  if (hoveredIndex.value === null) return null
  if (activeMode.value === 'total') {
    return totalCoords.value[hoveredIndex.value] ?? null
  }
  if (!hoveredStrategyKey.value) return null
  const found = strategyPaths.value.find((s) => s.strategy === hoveredStrategyKey.value)
  return found?.coords[hoveredIndex.value] ?? null
})

function handleTotalMouseMove(event: MouseEvent) {
  const coords = totalCoords.value
  if (coords.length === 0) return
  const svg = event.currentTarget as SVGSVGElement | null
  if (!svg) return
  const rect = svg.getBoundingClientRect()
  const svgX = ((event.clientX - rect.left) / (rect.width || 1)) * WIDTH
  let bestIdx = 0
  let bestDist = Infinity
  coords.forEach((c, idx) => {
    const dist = Math.abs(c.x - svgX)
    if (dist < bestDist) {
      bestDist = dist
      bestIdx = idx
    }
  })
  hoveredIndex.value = bestIdx
  hoveredStrategyKey.value = null
}

function clearHover() {
  hoveredIndex.value = null
  hoveredStrategyKey.value = null
}

function tooltipXPercent(x: number): number {
  return Math.min(82, Math.max(18, (x / WIDTH) * 100))
}
</script>

<template>
  <section class="chart-card card">
    <div class="chart-header">
      <div>
        <h2 class="chart-title">Cumulative Realized P&amp;L</h2>
        <p class="chart-subtitle">
          <template v-if="activeMode === 'total'">
            {{ totalCurve.length }} closed/realized option
            {{ totalCurve.length === 1 ? 'trade' : 'trades' }}
            <span v-if="selectedStrategy !== 'ALL'"> · Filtered to {{ selectedStrategy }}</span>
          </template>
          <template v-else>
            Comparing {{ strategyCurves.length }} strategies on shared timeline
          </template>
        </p>
      </div>

      <div v-if="canCompareStrategies && selectedStrategy === 'ALL'" class="mode-toggle">
        <button
          type="button"
          class="mode-btn"
          :class="{ active: chartMode === 'total' }"
          @click="chartMode = 'total'"
        >
          Total Portfolio
        </button>
        <button
          type="button"
          class="mode-btn"
          :class="{ active: chartMode === 'strategies' }"
          @click="chartMode = 'strategies'"
        >
          Compare Strategies
        </button>
      </div>
    </div>

    <div v-if="totalCurve.length === 0" class="chart-empty">
      <span>No closed or realized trades with P&amp;L yet.</span>
    </div>

    <div v-else class="chart-wrap">
      <svg
        :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
        class="chart-svg"
        role="img"
        aria-label="Cumulative realized P&L chart"
        @mousemove="activeMode === 'total' ? handleTotalMouseMove($event) : undefined"
        @mouseleave="clearHover"
      >
        <defs>
          <linearGradient id="equityAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="totalStrokeColor" stop-opacity="0.28" />
            <stop offset="100%" :stop-color="totalStrokeColor" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- Grid lines and Y ticks -->
        <g v-for="tick in yTicks" :key="tick.value">
          <line
            :x1="PAD.left"
            :x2="WIDTH - PAD.right"
            :y1="tick.y"
            :y2="tick.y"
            stroke="#1f2a3c"
            stroke-width="1"
          />
          <text
            :x="PAD.left - 10"
            :y="tick.y + 4"
            text-anchor="end"
            fill="#64748b"
            font-size="11"
            class="mono"
          >
            {{ tick.label }}
          </text>
        </g>

        <!-- Zero baseline -->
        <line
          :x1="PAD.left"
          :x2="WIDTH - PAD.right"
          :y1="zeroY"
          :y2="zeroY"
          stroke="#475569"
          stroke-width="1.2"
          stroke-dasharray="4 4"
        />

        <!-- X labels -->
        <g v-for="(lbl, idx) in xLabels" :key="`${lbl.label}-${idx}`">
          <text
            :x="lbl.x"
            :y="HEIGHT - 10"
            text-anchor="middle"
            fill="#64748b"
            font-size="11"
          >
            {{ lbl.label }}
          </text>
        </g>

        <!-- Total Portfolio mode -->
        <template v-if="activeMode === 'total'">
          <path :d="totalAreaPath" fill="url(#equityAreaGrad)" />
          <path
            :d="totalLinePath"
            fill="none"
            :stroke="totalStrokeColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle
            v-for="(c, idx) in totalCoords"
            :key="idx"
            :cx="c.x"
            :cy="c.y"
            :r="hoveredIndex === idx ? 5.5 : 3"
            :fill="c.point.tradePnl >= 0 ? '#34d399' : '#fb7185'"
            stroke="#090d12"
            stroke-width="1.5"
          />
        </template>

        <!-- Compare Strategies mode -->
        <template v-else>
          <g v-for="s in strategyPaths" :key="s.strategy">
            <path
              :d="s.path"
              fill="none"
              :stroke="s.color"
              :stroke-width="hoveredStrategyKey === s.strategy ? 3.2 : 2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              :opacity="hoveredStrategyKey && hoveredStrategyKey !== s.strategy ? 0.28 : 0.95"
            />
            <circle
              v-for="(c, idx) in s.coords"
              :key="`${s.strategy}-${idx}`"
              :cx="c.x"
              :cy="c.y"
              :r="hoveredStrategyKey === s.strategy && hoveredIndex === idx ? 5.5 : 3.5"
              :fill="s.color"
              stroke="#090d12"
              stroke-width="1.4"
              class="pt-hit"
              @mouseenter="
                () => {
                  hoveredStrategyKey = s.strategy
                  hoveredIndex = idx
                }
              "
            />
          </g>
        </template>

        <!-- Hover crosshair -->
        <line
          v-if="activeHoverCoord"
          :x1="activeHoverCoord.x"
          :x2="activeHoverCoord.x"
          :y1="PAD.top"
          :y2="HEIGHT - PAD.bottom"
          stroke="#64748b"
          stroke-width="1"
          stroke-dasharray="3 3"
          pointer-events="none"
        />
      </svg>

      <!-- Floating Tooltip -->
      <div
        v-if="activeHoverCoord"
        class="chart-tooltip"
        :style="{ left: `${tooltipXPercent(activeHoverCoord.x)}%` }"
      >
        <div class="tooltip-date">
          {{ activeHoverCoord.point.dateLabel }} · {{ activeHoverCoord.point.strategy }}
        </div>
        <div class="tooltip-contract mono">{{ activeHoverCoord.point.contractLabel }}</div>
        <div class="tooltip-row">
          <span>Trade P&amp;L</span>
          <span
            class="mono"
            :class="activeHoverCoord.point.tradePnl >= 0 ? 'text-pos' : 'text-neg'"
          >
            {{ formatSignedCurrency(activeHoverCoord.point.tradePnl) }}
          </span>
        </div>
        <div class="tooltip-row">
          <span>Cumulative</span>
          <span
            class="mono"
            :class="activeHoverCoord.point.cumulativePnl >= 0 ? 'text-pos' : 'text-neg'"
          >
            {{ formatSignedCurrency(activeHoverCoord.point.cumulativePnl) }}
          </span>
        </div>
      </div>

      <!-- Legend for Compare Strategies mode -->
      <div v-if="activeMode === 'strategies'" class="chart-legend">
        <button
          v-for="s in strategyPaths"
          :key="s.strategy"
          type="button"
          class="legend-item"
          :class="{ dim: hoveredStrategyKey && hoveredStrategyKey !== s.strategy }"
          @mouseenter="hoveredStrategyKey = s.strategy"
          @mouseleave="hoveredStrategyKey = null"
        >
          <span class="legend-dot" :style="{ backgroundColor: s.color }"></span>
          <span class="legend-name">{{ s.strategy }}</span>
          <span class="mono" :class="s.finalPnl >= 0 ? 'text-pos' : 'text-neg'">
            {{ formatSignedCurrency(s.finalPnl, 0) }}
          </span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.chart-card {
  padding: 16px 18px 18px;
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.chart-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.chart-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.mode-toggle {
  display: inline-flex;
  padding: 3px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.mode-btn {
  border: none;
  background: transparent;
  padding: 4px 10px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.mode-btn.active {
  background-color: var(--bg-surface-elevated);
  color: var(--text-primary);
}

.chart-empty {
  height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  font-size: 13px;
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-md);
}

.chart-wrap {
  position: relative;
}

.chart-svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}

.pt-hit {
  cursor: pointer;
}

.chart-tooltip {
  position: absolute;
  top: 8px;
  transform: translateX(-50%);
  pointer-events: none;
  background-color: rgba(15, 23, 36, 0.96);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 8px 11px;
  min-width: 195px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
  z-index: 10;
}

.tooltip-date {
  font-size: 11px;
  color: var(--text-secondary);
}

.tooltip-contract {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 2px 0 6px;
}

.tooltip-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--border-subtle);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  padding: 4px 10px;
  font-size: 12px;
  color: var(--text-primary);
  transition: opacity 0.15s ease;
}

.legend-item.dim {
  opacity: 0.45;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.legend-name {
  font-weight: 500;
}
</style>

