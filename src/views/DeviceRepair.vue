<script setup lang="ts">
import { getGroupedParts, type GroupedPartGroup } from '@/api/partPriceApi'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useBrands } from '@/composables/useBrands'
import AppleIcon from '@/components/icons/AppleIcon.vue'
import SamsungIcon from '@/components/icons/SamsungIcon.vue'
import OppoIcon from '@/components/icons/OppoIcon.vue'

const groups = ref<GroupedPartGroup[]>([])
const selectedBrand = ref('All')
const { brands, loadBrands } = useBrands()
const searchQuery = ref('')
const loading = ref(true)
const error = ref('')
let requestController: AbortController | undefined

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
        ...group.parts.map((part) => part.partType),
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
  loadGroupedParts()
})
onBeforeUnmount(() => requestController?.abort())
</script>

<template>
  <div class="-mt-4 -mb-4 flex min-h-[calc(100dvh-3.5rem)] flex-col gap-2 p-4">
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

    <div v-if="loading" class="grid min-h-64 place-items-center text-sm text-muted">
      <span class="flex items-center gap-2">
        <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
        Loading parts…
      </span>
    </div>
    <div v-else-if="error" class="grid min-h-64 place-items-center text-sm text-red-600">
      {{ error }}
    </div>
    <div
      v-else-if="!filteredGroups.length"
      class="grid min-h-64 place-items-center text-sm text-muted"
    >
      No matching devices found.
    </div>
    <div v-else class="grid grid-cols-1 items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
      <article
        v-for="group in filteredGroups"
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
              <p class="truncate text-sm font-medium" :title="part.partType">
                {{ part.partType }}
              </p>
              <span
                class="flex shrink-0 items-center gap-3 rounded-sm px-1.5 py-1 text-[10px]"
                :class="part.quantity > 0 ? 'text-green-700' : 'text-red-600'"
                :title="part.quantity > 0 ? `${part.quantity} in stock` : 'Out of stock'"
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
</template>
