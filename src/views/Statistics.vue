<script setup lang="ts">
import axios from 'axios'
import { computed, onBeforeUnmount, watch, ref } from 'vue'
import {
  getPopularModelsReport,
  type PopularModelReport,
} from '@/api/generalCustomerApi'

const rows = ref<PopularModelReport[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const error = ref('')
let controller: AbortController | null = null

const pageSizeOptions = [10, 25, 50, 100].map((value) => ({
  label: `${value} per page`,
  value,
}))
const rangeStart = computed(() => (total.value ? (page.value - 1) * pageSize.value + 1 : 0))
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))

function formatMoney(value: string | number) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return String(value)
  return new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency: 'NZD',
  }).format(amount)
}

async function loadStatistics() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''

  try {
    const result = await getPopularModelsReport(
      { page: page.value, pageSize: pageSize.value },
      current.signal,
    )
    rows.value = result.report ?? []
    total.value = Number(result.total ?? 0)
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    error.value = 'Could not load popular models.'
  } finally {
    if (controller === current) loading.value = false
  }
}

watch([page, pageSize], loadStatistics, { immediate: true })
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div class="flex min-h-full flex-col gap-4">
    <div>
      <h1 class="text-xl font-semibold">Statistics</h1>
      <p class="mt-1 text-sm text-muted">Popular device models by repair count</p>
    </div>

    <section class="flex min-h-0 flex-1 flex-col rounded-md border border-default bg-default">
      <div class="flex items-center justify-between gap-3 border-b border-default px-4 py-3">
        <h2 class="text-base font-semibold">Popular models</h2>
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Refresh popular models"
          :loading="loading"
          @click="loadStatistics"
        />
      </div>

      <div class="relative min-h-0 flex-1 overflow-x-auto">
        <table class="w-full min-w-[720px] text-left text-sm">
          <thead class="sticky top-0 z-10 bg-elevated text-xs uppercase text-muted">
            <tr>
              <th class="px-4 py-3 font-medium">Device model</th>
              <th class="px-4 py-3 font-medium">Type</th>
              <th class="px-4 py-3 font-medium">Retail price</th>
              <th class="px-4 py-3 font-medium">Repair count</th>
              <th class="px-4 py-3 font-medium">Popular</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="row in rows" :key="`${row.deviceType}-${row.deviceModel}`">
              <td class="px-4 py-3 font-medium">{{ row.deviceModel || '—' }}</td>
              <td class="px-4 py-3">{{ row.deviceType || '—' }}</td>
              <td class="px-4 py-3 tabular-nums">{{ formatMoney(row.retailPrice) }}</td>
              <td class="px-4 py-3 tabular-nums">{{ row.repairCounts }}</td>
              <td class="px-4 py-3">
                <UBadge :color="row.popular ? 'success' : 'neutral'" variant="subtle">
                  {{ row.popular ? 'Yes' : 'No' }}
                </UBadge>
              </td>
            </tr>
            <tr v-if="!loading && !error && rows.length === 0">
              <td colspan="5" class="px-4 py-10 text-center text-muted">No statistics found.</td>
            </tr>
            <tr v-if="error">
              <td colspan="5" class="px-4 py-10 text-center text-red-600">{{ error }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-default/70">
          <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
        </div>
      </div>
    </section>

    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <div class="flex items-center gap-2">
        <span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span>
        <USelect v-model="pageSize" :items="pageSizeOptions" value-key="value" class="w-36" />
      </div>
      <UPagination
        v-model:page="page"
        color="neutral"
        active-color="neutral"
        :items-per-page="pageSize"
        :total="total"
      />
    </footer>
  </div>
</template>
