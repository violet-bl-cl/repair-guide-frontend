<script setup lang="ts">
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js'
import { computed, onMounted, ref } from 'vue'
import { Bar } from 'vue-chartjs'
import { getQuantitiesByBrand, type BrandQuantity } from '@/api/partPriceApi'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const brands = [
  { name: 'Apple', color: '#171717' },
  { name: 'Samsung', color: '#2563eb' },
  { name: 'Oppo', color: '#16a34a' },
] as const
const screenPartId = 1

const chartRows = ref<BrandQuantity[]>([])
const loading = ref(true)
const error = ref('')

const brandCharts = computed(() =>
  brands.map((brand) => {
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

async function loadQuantities() {
  loading.value = true
  error.value = ''

  try {
    const rowsByBrand = await Promise.all(
      brands.map(({ name }) => getQuantitiesByBrand({ brand: name, partId: screenPartId })),
    )
    chartRows.value = rowsByBrand.flat()
  } catch {
    error.value = 'Could not load brand quantities.'
  } finally {
    loading.value = false
  }
}

onMounted(loadQuantities)
</script>

<template>
  <div
    class="flex min-h-full flex-col items-start gap-3 xl:h-[calc(100dvh-6rem)] xl:min-h-0 xl:flex-row"
  >
    <section
      class="min-w-0 w-full rounded-md border border-default bg-default p-4 xl:h-full xl:flex xl:min-h-0 xl:flex-[2] xl:flex-col xl:overflow-hidden"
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
          aria-label="Refresh customer report"
          :loading="loading"
          @click="loadQuantities"
        />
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
      <div v-else class="grid min-w-0 grid-cols-1 gap-3 xl:min-h-0 xl:flex-1 xl:grid-rows-3">
        <section
          v-for="chart in brandCharts"
          :key="chart.name"
          class="min-h-0 min-w-0 rounded-md border border-default p-3 xl:flex xl:flex-col"
        >
          <h3 class="mb-2 flex shrink-0 items-center gap-2 text-sm font-semibold">
            <span class="size-2.5 rounded-sm" :style="{ backgroundColor: chart.color }" />
            {{ chart.name }}
          </h3>
          <div class="overflow-x-auto xl:min-h-0 xl:flex-1">
            <div
              class="relative h-64 w-full xl:h-full"
              :style="{ minWidth: `${Math.max(chart.rows.length * 34, 220)}px` }"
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
    </section>

    <section class="min-h-56 min-w-0 w-full rounded-md bg-green-100 p-4 xl:flex-1">
      Customer Report SCR (incomplete, complete one goes to the customer SCR database)
    </section>
    <section
      class="flex h-[min(70vh,560px)] min-h-96 min-w-0 w-full flex-col overflow-hidden rounded-md border border-default bg-default p-3 xl:h-full xl:w-[400px] xl:shrink-0"
    >
      <LowStockView class="min-h-0 flex-1" />
    </section>
  </div>
</template>
