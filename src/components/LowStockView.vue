<script setup lang="ts">
import axios from 'axios'
import { computed, ref, watch } from 'vue'
import {
  getPriorityRestockParts,
  type PriorityRestockBrand,
  type PriorityRestockPart,
} from '@/api/partPriceApi'

type PriorityRestockRow = {
  brand: string
  model: string
  year: string
  priority: string
  parts: PriorityRestockPart[]
}

const groups = ref<PriorityRestockBrand[]>([])
const page = ref(1)
const pageSize = ref(18)
const loading = ref(false)
const error = ref<string | null>(null)
const screenPartIds = new Set([1, 15, 16, 17])

function isScreenPart(partId: number) {
  return screenPartIds.has(partId)
}

const rows = computed<PriorityRestockRow[]>(() => {
  const grouped = new Map<string, PriorityRestockRow>()

  groups.value.forEach((group) => {
    const models = group.models?.length
      ? group.models
      : group.parts?.length
        ? [
            {
              year: group.parts[0]?.year || '',
              brandId: group.parts[0]?.brandId || 0,
              modelId: group.parts[0]?.modelId || 0,
              model: group.parts[0]?.model || 'Unknown model',
              parts: group.parts,
            },
          ]
        : []

    models.forEach((model) => {
      const brand = model.parts[0]?.brand || group.brand
      const key = `${brand.trim().toLowerCase()}|${model.model.trim().toLowerCase()}`
      const existing = grouped.get(key)

      if (existing) {
        existing.parts.push(...model.parts)
        if (model.parts.some((part) => part.priority.toLowerCase() === 'high')) {
          existing.priority = 'High'
        }
        return
      }

      grouped.set(key, {
        brand,
        model: model.model,
        year: model.year,
        priority: model.parts.some((part) => part.priority.toLowerCase() === 'high')
          ? 'High'
          : model.parts[0]?.priority || 'Normal',
        parts: [...model.parts],
      })
    })
  })

  const groupedRows = [...grouped.values()]
  groupedRows.forEach((row) => {
    row.parts.sort((a, b) => Number(isScreenPart(b.partId)) - Number(isScreenPart(a.partId)))
  })

  return groupedRows.sort((a, b) => {
    const screenA = a.parts.some((part) => isScreenPart(part.partId))
    const screenB = b.parts.some((part) => isScreenPart(part.partId))
    if (screenA !== screenB) return Number(screenB) - Number(screenA)

    const repairsA = a.parts.reduce((total, part) => total + (Number(part.customerRepairCount) || 0), 0)
    const repairsB = b.parts.reduce((total, part) => total + (Number(part.customerRepairCount) || 0), 0)
    return repairsB - repairsA || a.model.localeCompare(b.model)
  })
})
const paginatedRows = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return rows.value.slice(start, start + pageSize.value)
})
const pageStart = computed(() => (rows.value.length ? (page.value - 1) * pageSize.value + 1 : 0))
const pageEnd = computed(() => Math.min(page.value * pageSize.value, rows.value.length))

async function fetchPriorityRestock() {
  loading.value = true
  error.value = null

  try {
    groups.value = (await getPriorityRestockParts()) ?? []
    if (page.value > Math.max(1, Math.ceil(rows.value.length / pageSize.value))) page.value = 1
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    error.value = 'Failed to load priority restock parts.'
  } finally {
    loading.value = false
  }
}

watch(pageSize, () => {
  page.value = 1
})

fetchPriorityRestock()

defineExpose({ refresh: fetchPriorityRestock })
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="flex shrink-0 items-center justify-between border-b border-default px-2 py-1">
      <span class="text-xs font-semibold">Priority Restock</span>
      <div class="flex items-center gap-2">
        <span class="text-xs text-muted">{{ rows.length }} items</span>
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="ghost"
          size="xs"
          aria-label="Refresh priority restock parts"
          :loading="loading"
          @click="fetchPriorityRestock"
        />
      </div>
    </div>

    <p v-if="error" class="shrink-0 px-2 py-1 text-xs text-red-500">{{ error }}</p>
    <div v-else-if="loading" class="grid min-h-0 flex-1 place-items-center text-sm text-muted">
      Loading priority restock parts…
    </div>
    <div
      v-else-if="!paginatedRows.length"
      class="grid min-h-0 flex-1 place-items-center text-sm text-muted"
    >
      No priority restock parts found.
    </div>
    <div v-else class="min-h-0 flex-1 overflow-y-auto p-2">
      <div class="grid grid-cols-3 gap-2">
        <article
          v-for="model in paginatedRows"
          :key="`${model.brand}-${model.model}`"
          class="min-w-0 rounded-md border border-default bg-default p-3"
        >
          <header class="flex items-start justify-between gap-2 border-b border-default pb-2">
            <div class="min-w-0">
              <h3 class="truncate text-sm font-semibold">Device Information</h3>
              <p class="mt-1 truncate text-xs text-muted">{{ model.brand }} · {{ model.model }} · {{ model.year }}</p>
            </div>
            <span
              class="shrink-0 text-[10px] font-semibold"
              :class="model.priority.toLowerCase() === 'high' ? 'text-red-600' : 'text-yellow-600'"
            >
              {{ model.priority }}
            </span>
          </header>
          <div class="mt-2 divide-y divide-default">
            <div
              v-for="part in model.parts"
              :key="`${part.id}-${part.partId}`"
              class="grid grid-cols-[1fr_auto] gap-2 py-1.5 text-xs"
            >
              <span
                class="truncate"
                :class="isScreenPart(part.partId) ? 'font-semibold text-[#007acc]' : undefined"
              >
                {{ part.name || part.partType }}
                <span v-if="part.name && part.partType" class="font-normal text-muted">
                  · {{ part.partType }}
                </span>
              </span>
              <span
                class="font-semibold"
                :class="part.quantity === 0 ? 'text-red-600' : 'text-yellow-600'"
              >
                Qty {{ part.quantity }}
              </span>
              <span class="text-[10px] text-muted">{{ part.status }}</span>
              <span class="text-right text-[10px] text-muted">{{ part.customerRepairCount }} repairs</span>
            </div>
          </div>
        </article>
      </div>
    </div>

    <div class="flex shrink-0 items-center justify-between gap-2 border-t border-default px-2 py-1">
      <div class="flex items-center gap-2 text-xs text-muted">
        <span>{{ pageStart }}–{{ pageEnd }} of {{ rows.length }}</span>
        <USelect
          v-model="pageSize"
          :items="[6, 12, 18]"
          size="xs"
          class="w-20"
          aria-label="Priority restock items per page"
        />
      </div>
      <UPagination
        v-model:page="page"
        size="xs"
        color="neutral"
        active-color="neutral"
        :items-per-page="pageSize"
        :total="rows.length"
      />
    </div>
  </div>
</template>
