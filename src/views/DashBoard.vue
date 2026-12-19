<script setup lang="ts">
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Bar, Pie } from 'vue-chartjs'
import type { TableColumn } from '@nuxt/ui'
import axios from 'axios'
import {
  getPartsByEditDate,
  getQuantitiesByBrand,
  type BrandQuantity,
  type Part,
} from '@/api/partPriceApi'
import { useBrands } from '@/composables/useBrands'
import { useCategoryItems } from '@/composables/useCategoryItems'

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const brandColors = ['#171717', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2']
const { brands: availableBrands, loadBrands } = useBrands()
const { items: partItems, loadItems: loadParts } = useCategoryItems('part')
const screenPartId = computed(
  () => partItems.value.find((part) => part.name.trim().toLowerCase() === 'screen')?.index ?? 1,
)
const screenPartIds = computed(() => [...new Set([screenPartId.value, 15, 16, 17])])

const chartRows = ref<BrandQuantity[]>([])
const pieRows = ref<BrandQuantity[]>([])
const selectedBrand = ref('')
const loading = ref(true)
const error = ref('')
const recentParts = ref<Part[]>([])
const recentPartsTotal = ref(0)
const recentPartsPage = ref(1)
const recentPartsPageSize = 25
const recentPartsLoading = ref(true)
const recentPartsError = ref('')
let recentPartsController: AbortController | null = null

const brandDefinitions = computed(() =>
  availableBrands.value.map((brand, index) => ({
    name: brand.name,
    color: brandColors[index % brandColors.length],
  })),
)
const brandSelectItems = computed(() =>
  brandDefinitions.value.map((brand) => ({
    label: brand.name,
    value: brand.name,
    color: brand.color,
  })),
)
const selectedBrandColor = computed(
  () => brandDefinitions.value.find((brand) => brand.name === selectedBrand.value)?.color,
)
const selectedBrandRows = computed(() =>
  pieRows.value.filter(
    (row) => row.brand.trim().toLowerCase() === selectedBrand.value.trim().toLowerCase(),
  ),
)
const modelPieData = computed(() => ({
  labels: selectedBrandRows.value.map((row) => row.name || 'Unnamed model'),
  datasets: [
    {
      data: selectedBrandRows.value.map((row) => Number(row.quantity) || 0),
      backgroundColor: ['#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2', '#dc2626', '#64748b'],
      borderColor: '#ffffff',
      borderWidth: 2,
    },
  ],
}))
const modelPieOptions: ChartOptions<'pie'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        font: { size: 9 },
        boxWidth: 10,
        boxHeight: 10,
        padding: 6,
      },
    },
  },
}

const brandCharts = computed(() =>
  brandDefinitions.value
    .filter((brand) => !selectedBrand.value || brand.name === selectedBrand.value)
    .map((brand) => {
    const rows = chartRows.value.filter(
      (row) => row.brand.trim().toLowerCase() === brand.name.toLowerCase(),
    )

    return {
      ...brand,
      rows,
      data: {
        labels: rows.map((row) => row.name || 'Unnamed part'),
        datasets: [
          {
            label: 'Quantity',
            data: rows.map((row) => Number(row.quantity) || 0),
            backgroundColor: brand.color,
            borderRadius: 4,
            borderSkipped: false,
            maxBarThickness: 28,
          },
        ],
      },
    }
    }),
)

const chartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: {
        autoSkip: false,
        minRotation: 90,
        maxRotation: 90,
        font: { size: 8 },
      },
    },
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
      grid: { color: '#e5e7eb' },
    },
  },
}

const recentEdits = computed(() => recentParts.value)

function formatEditDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

const recentPartColumns: TableColumn<Part>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'brand', header: 'Brand' },
  { accessorKey: 'model', header: 'Model' },
  { id: 'quantity', header: 'Qty', accessorFn: (part) => part.quantity ?? 0 },
  {
    id: 'editDate',
    header: 'Last Edited',
    accessorFn: (part) => formatEditDate(part.editDate),
  },
]

async function loadQuantities() {
  loading.value = true
  error.value = ''

  try {
    const rowsByBrand = await Promise.all(
      availableBrands.value.map(({ name }) =>
        Promise.all(
          screenPartIds.value.map((partId) => getQuantitiesByBrand({ brand: name, partId })),
        ),
      ),
    )
    chartRows.value = rowsByBrand.map((brandRows) => brandRows[0] ?? []).flat()

    const mergedRows = new Map<string, BrandQuantity>()
    rowsByBrand.flat(2).forEach((row) => {
      const key = `${row.brand.trim().toLowerCase()}|${row.name.trim().toLowerCase()}`
      const existing = mergedRows.get(key)
      if (existing) existing.quantity += Number(row.quantity) || 0
      else mergedRows.set(key, { ...row, quantity: Number(row.quantity) || 0 })
    })
    pieRows.value = [...mergedRows.values()]
  } catch {
    error.value = 'Could not load brand quantities.'
  } finally {
    loading.value = false
  }
}

async function loadDashboard() {
  await loadBrands()
  await loadParts()
  if (!selectedBrand.value && availableBrands.value.length) {
    selectedBrand.value = availableBrands.value[0].name
  }
  await loadQuantities()
}

async function loadRecentParts() {
  recentPartsController?.abort()
  const controller = new AbortController()
  recentPartsController = controller
  recentPartsLoading.value = true
  recentPartsError.value = ''

  try {
    const result = await getPartsByEditDate(
      { page: recentPartsPage.value, pageSize: recentPartsPageSize },
      controller.signal,
    )
    recentParts.value = result.data ?? []
    recentPartsTotal.value = result.total ?? 0
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    recentPartsError.value = 'Could not load recent edits.'
  } finally {
    if (recentPartsController === controller) recentPartsLoading.value = false
  }
}

watch(recentPartsPage, loadRecentParts, { immediate: true })

onMounted(loadDashboard)

onBeforeUnmount(() => recentPartsController?.abort())
</script>

<template>
  <div
    class="flex min-h-full flex-col items-start gap-3 xl:h-[calc(100dvh-6rem)] xl:min-h-0 xl:flex-row"
  >
    <section
      class="min-w-0 w-full rounded-md border border-default bg-default p-4 xl:h-full xl:flex xl:min-h-0 xl:w-0 xl:flex-1 xl:flex-col xl:overflow-hidden"
    >
      <div class="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold">Screen Reports</h2>
          <p class="mt-1 text-xs text-muted">Screen parts only</p>
        </div>
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Refresh screen reports"
          :loading="loading"
          @click="loadQuantities"
        />
      </div>

      <div v-if="availableBrands.length" class="mb-4 flex items-center gap-2">
        <label for="screen-report-brand" class="text-xs font-medium text-muted">Brand</label>
        <USelect
          id="screen-report-brand"
          v-model="selectedBrand"
          :items="brandSelectItems"
          value-key="value"
          class="w-52"
          aria-label="Select screen report brand"
        >
          <template #leading>
            <span
              class="size-2.5 rounded-sm"
              :style="{ backgroundColor: selectedBrandColor }"
            />
          </template>
          <template #item="{ item }">
            <span
              class="size-2.5 shrink-0 rounded-sm"
              :style="{ backgroundColor: item.color }"
            />
            <span>{{ item.label }}</span>
          </template>
        </USelect>
      </div>

      <div
        v-if="loading"
        class="grid min-h-64 place-items-center text-sm text-muted xl:min-h-0 xl:flex-1"
      >
        Loading quantities…
      </div>
      <div
        v-else-if="error"
        class="grid min-h-64 place-items-center text-sm text-red-600 xl:min-h-0 xl:flex-1"
      >
        {{ error }}
      </div>
      <div v-else class="min-h-0 xl:flex xl:flex-1 xl:flex-col xl:gap-3">
        <div class="grid min-h-0 min-w-0 grid-cols-1 gap-3 xl:flex-1 xl:grid-rows-1">
          <section
            v-for="chart in brandCharts"
            :key="chart.name"
            class="min-h-0 min-w-0 rounded-md border border-default p-3 xl:flex xl:flex-1 xl:flex-col"
          >
            <h3 class="mb-2 flex shrink-0 items-center gap-2 text-sm font-semibold">
              <span class="size-2.5 rounded-sm" :style="{ backgroundColor: chart.color }" />
              {{ chart.name }}
            </h3>
            <div class="overflow-x-auto xl:min-h-0 xl:flex-1">
              <div
                class="relative h-72 w-full max-w-full xl:h-full"
                :style="{ minWidth: `${Math.max(chart.rows.length * 40, 240)}px` }"
              >
                <div
                  v-if="!chart.rows.length"
                  class="grid h-full place-items-center text-xs text-muted"
                >
                  No screen parts found.
                </div>
                <Bar v-else :data="chart.data" :options="chartOptions" />
              </div>
            </div>
          </section>
        </div>

        <section class="mt-3 flex min-h-0 min-w-0 flex-1 flex-col rounded-md border border-default p-3 xl:mt-0">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold">{{ selectedBrand }} models</h3>
            <p class="text-xs text-muted">Quantity split by model for the selected brand.</p>
          </div>
        </div>
        <div v-if="selectedBrandRows.length" class="relative min-h-0 h-56 w-full max-w-full flex-1">
          <Pie :key="selectedBrand" :data="modelPieData" :options="modelPieOptions" />
        </div>
        <p v-else class="py-8 text-center text-xs text-muted">No model quantity data available.</p>
        </section>
      </div>
    </section>

    <section
      class="flex h-[min(70vh,560px)] min-h-96 min-w-0 w-full flex-col overflow-hidden rounded-md border border-default bg-default p-3 xl:h-full xl:w-0 xl:flex-1"
    >
      <div class="flex shrink-0 items-center justify-between border-b border-default px-2 py-1">
        <span class="text-xs font-semibold">Latest Modified Time</span>
        <div class="flex items-center gap-2">
          <span class="text-xs text-muted">{{ recentPartsTotal }} items</span>
          <UButton
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="ghost"
            size="xs"
            aria-label="Refresh latest modified parts"
            :loading="recentPartsLoading"
            @click="loadRecentParts"
          />
        </div>
      </div>
      <div
        v-if="recentPartsLoading"
        class="grid min-h-0 flex-1 place-items-center text-sm text-muted"
      >
        Loading recent edits…
      </div>
      <p v-else-if="recentPartsError" class="px-2 py-2 text-xs text-red-500">
        {{ recentPartsError }}
      </p>
      <div
        v-else-if="!recentEdits.length"
        class="grid min-h-0 flex-1 place-items-center text-sm text-muted"
      >
        No recent edits found.
      </div>
      <div v-else class="relative min-h-0 flex-1 overflow-hidden">
        <UTable
          :data="recentEdits"
          :columns="recentPartColumns"
          :ui="{
            root: 'h-full overflow-auto',
            base: 'w-full min-w-[32rem] table-fixed',
            thead: 'sticky top-0 z-10 bg-default',
            th: 'px-2 py-1 text-[10.5px]',
            td: 'px-2 py-1 text-[10.5px]',
          }"
        />
      </div>
      <div class="flex shrink-0 justify-end border-t border-default px-2 py-1">
        <UPagination
          v-model:page="recentPartsPage"
          size="xs"
          color="neutral"
          active-color="neutral"
          :items-per-page="recentPartsPageSize"
          :total="recentPartsTotal"
        />
      </div>
    </section>
    <section
      class="flex h-[min(70vh,560px)] min-h-96 min-w-0 w-full flex-col overflow-hidden rounded-md border border-default bg-default p-3 xl:h-full xl:w-0 xl:flex-1"
    >
      <LowStockView class="min-h-0 flex-1" />
    </section>
  </div>
</template>
