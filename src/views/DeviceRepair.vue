<script setup lang="ts">
import { getGroupedParts, type GroupedPartGroup } from '@/api/partPriceApi'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useBrands } from '@/composables/useBrands'
import { useCategoryItems } from '@/composables/useCategoryItems'
import AppleIcon from '@/components/icons/AppleIcon.vue'
import SamsungIcon from '@/components/icons/SamsungIcon.vue'
import OppoIcon from '@/components/icons/OppoIcon.vue'

const groups = ref<GroupedPartGroup[]>([])
const selectedBrand = ref('All')
const { brands, loadBrands } = useBrands()
const { itemNames: partNames, loadItems: loadParts } = useCategoryItems('part')
const searchQuery = ref('')
const loading = ref(true)
const error = ref('')
const page = ref(1)
const pageSize = ref(9)
let requestController: AbortController | undefined

const partTypeName = (part: { partId: number; partType: string }) =>
  part.partType?.trim() || partNames.value[part.partId] || `Part ${part.partId}`

const brandItems = computed(() => [
  { label: 'All brands', value: 'All' },
  ...brands.value.map((brand) => ({ label: brand.name, value: brand.name })),
])
const brandIcons = {
  Apple: AppleIcon,
  Samsung: SamsungIcon,
  Oppo: OppoIcon,
}

const filteredGroups = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  return groups.value.filter((group) => {
    const matchesBrand = selectedBrand.value === 'All' || group.parent.brand === selectedBrand.value
    const matchesSearch =
      !query ||
      [
        group.parent.brand,
        group.parent.model,
        group.parent.name,
        group.parent.code,
        ...group.parts.map((part) => partTypeName(part)),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query)

    return matchesBrand && matchesSearch
  })
})

const visiblePartCount = computed(() =>
  filteredGroups.value.reduce((count, group) => count + group.parts.length, 0),
)
const pageSizeItems = [9, 18, 27, 45].map((value) => ({
  label: `${value} devices per page`,
  value,
}))
const totalPages = computed(() => Math.max(1, Math.ceil(filteredGroups.value.length / pageSize.value)))
const paginatedGroups = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredGroups.value.slice(start, start + pageSize.value)
})
const pageStart = computed(() =>
  filteredGroups.value.length ? (page.value - 1) * pageSize.value + 1 : 0,
)
const pageEnd = computed(() => Math.min(page.value * pageSize.value, filteredGroups.value.length))

watch([selectedBrand, searchQuery, pageSize], () => {
  page.value = 1
})
watch(totalPages, (value) => {
  if (page.value > value) page.value = value
})

function formatPrice(value: number | null) {
  if (value === null || !Number.isFinite(value)) return 'Price unavailable'
  return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(value)
}

async function loadGroupedParts() {
  requestController?.abort()
  const controller = new AbortController()
  requestController = controller
  loading.value = true
  error.value = ''

  try {
    groups.value = await getGroupedParts(controller.signal)
  } catch {
    if (!controller.signal.aborted) error.value = 'Could not load parts and prices.'
  } finally {
    if (requestController === controller) loading.value = false
  }
}

onMounted(() => {
  loadBrands()
  loadParts()
  loadGroupedParts()
})
onBeforeUnmount(() => requestController?.abort())
</script>

<template>
  <div class="mobile-page-shell -mt-4 -mb-4 flex h-[calc(100dvh-6rem)] min-h-0 flex-col gap-2 overflow-hidden p-4">
    <header
      class="sticky top-0 z-10 flex flex-col gap-2 border-b border-default bg-default/95 py-1 backdrop-blur sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-2">
        <UInput
          v-model="searchQuery"
          icon="i-lucide-search"
          placeholder="Search model or part"
          size="sm"
          class="w-full sm:w-64"
        />
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Refresh parts and prices"
          :loading="loading"
          @click="loadGroupedParts"
        />
      </div>

      <USelect
        v-model="selectedBrand"
        :items="brandItems"
        value-key="value"
        size="sm"
        class="w-44 shrink-0"
        aria-label="Filter parts by brand"
        :ui="{ content: 'z-[1100]' }"
      />
    </header>

    <div class="flex items-center justify-between text-xs text-muted">
      <!-- <h1 class="text-base font-semibold text-highlighted">Device Repair</h1> -->
      <span>{{ filteredGroups.length }} devices · {{ visiblePartCount }} parts</span>
    </div>

    <div v-if="loading" class="grid min-h-0 flex-1 place-items-center text-sm text-muted">
      <span class="flex items-center gap-2">
        <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
        Loading parts…
      </span>
    </div>
    <div v-else-if="error" class="grid min-h-0 flex-1 place-items-center text-sm text-red-600">
      {{ error }}
    </div>
    <div v-else-if="!filteredGroups.length" class="grid min-h-0 flex-1 place-items-center text-sm text-muted">
      No matching devices found.
    </div>
    <div v-else class="min-h-0 flex-1 overflow-y-auto pr-1">
      <div class="grid grid-cols-1 items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
      <article
        v-for="group in paginatedGroups"
        :key="group.parent.code"
        class="min-w-0 rounded-md border border-default bg-default p-4 shadow-sm"
      >
        <header class="flex h-10 items-start justify-between gap-3 border-b border-default pb-2">
          <div class="min-w-0">
            <h2 class="truncate text-sm font-semibold">Device Information</h2>
            <p class="mt-1 truncate text-xs text-muted">
              {{ group.parent.name }} · {{ group.parent.model }} · {{ group.parent.year }}
            </p>
          </div>
          <component
            :is="brandIcons[group.parent.brand as keyof typeof brandIcons]"
            v-if="group.parent.brand in brandIcons"
            class="max-h-9 w-auto max-w-12 shrink-0 object-contain"
            :aria-label="group.parent.brand"
          />
          <span v-else class="shrink-0 text-xs font-medium">{{ group.parent.brand }}</span>
        </header>

        <p class="mt-2 truncate text-xs text-muted" :title="group.parent.code">
          Code: {{ group.parent.code }}
        </p>

        <div class="mt-3 flex items-center justify-between border-b border-default pb-2">
          <h3 class="text-xs font-medium text-muted">Part</h3>
          <h3 class="text-xs font-medium text-muted">Retail Price</h3>
        </div>

        <div class="divide-y divide-default">
          <div
            v-for="part in group.parts"
            :key="part.partId"
            class="flex items-center justify-between gap-3 py-1"
          >
            <div class="flex min-w-0 flex-1 items-center justify-between gap-3">
              <p class="truncate text-sm font-medium" :title="partTypeName(part)">
                {{ partTypeName(part) }}
              </p>
              <span
                class="flex shrink-0 items-center gap-3 rounded-sm px-1.5 py-1 text-[10px]"
                :class="
                  part.quantity <= 0
                    ? 'text-red-600'
                    : part.quantity < 3
                      ? 'text-yellow-600'
                      : 'text-green-700'
                "
                :title="
                  part.quantity <= 0
                    ? 'Out of stock'
                    : part.quantity < 3
                      ? `${part.quantity} in stock (low stock)`
                      : `${part.quantity} in stock`
                "
              >
                <UIcon
                  :name="part.quantity > 0 ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
                  class="size-3"
                />
                Qty {{ part.quantity }}
              </span>
            </div>
            <p class="shrink-0 text-right text-sm font-semibold">
              {{ formatPrice(part.retailPrice) }}
            </p>
          </div>
        </div>
      </article>
      </div>
    </div>

    <footer
      v-if="!loading && !error && filteredGroups.length"
      class="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-default pt-2 text-xs text-muted"
    >
      <div class="flex items-center gap-2">
        <span>{{ pageStart }}–{{ pageEnd }} of {{ filteredGroups.length }}</span>
        <USelect
          v-model="pageSize"
          :items="pageSizeItems"
          value-key="value"
          size="sm"
          class="w-40"
          aria-label="Devices per page"
        />
      </div>
      <UPagination
        v-model:page="page"
        size="sm"
        color="neutral"
        active-color="neutral"
        :items-per-page="pageSize"
        :total="filteredGroups.length"
      />
    </footer>
  </div>
</template>
