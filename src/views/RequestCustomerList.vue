<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ArcElement, Chart as ChartJS, Legend, Tooltip, type ChartData, type ChartOptions } from 'chart.js'
import { Pie } from 'vue-chartjs'
import axios from 'axios'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import { getRequests, removeRequest, getCurrentRequestReport, getCurrentWeeklyRequestReport, type RequestRecord } from '@/api/requestApi'
import type { GeneralCustomerReport } from '@/api/generalCustomerApi'
import GeneralEditPopUp from '@/components/GeneralEditPopUp.vue'
import CustomerViewPopUp from '@/components/CustomerViewPopUp.vue'
import CustomerLabelPrintPopUp from '@/components/CustomerLabelPrintPopUp.vue'
import RequestAddPopUp from '@/components/RequestAddPopUp.vue'

const toast = useToast()
ChartJS.register(ArcElement, Tooltip, Legend)
const requests = ref<RequestRecord[]>([])
const reports = ref<GeneralCustomerReport[]>([])
const reportTab = ref<'monthly' | 'weekly'>('monthly')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const loading = ref(false)
const reportLoading = ref(false)
const error = ref('')
const reportError = ref('')
const filter = reactive({ customerName: '', phoneNumber: '', phoneModel: '', requestNumber: '' })
const requestAddOpen = ref(false)
const editOpen = ref(false)
const viewOpen = ref(false)
const labelOpen = ref(false)
const selected = ref<RequestRecord | null>(null)
let requestController: AbortController | null = null
let reportController: AbortController | null = null

const rangeStart = computed(() => (total.value ? (page.value - 1) * pageSize.value + 1 : 0))
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))
const reportTotal = computed(() => reports.value.reduce((sum, row) => sum + Number(row.total || 0), 0))
const reportPalette = ['#d44a3a', '#168c83', '#e2a72e', '#3574b8', '#659b4b', '#b75c91', '#6c6d9d', '#7d6a53']
const reportChartData = computed<ChartData<'pie', number[], string>>(() => ({
  labels: reports.value.map((row) => row.issues || 'Unspecified'),
  datasets: [{
    data: reports.value.map((row) => Number(row.total) || 0),
    backgroundColor: reports.value.map((_, index) => reportPalette[index % reportPalette.length]),
    borderColor: '#ffffff',
    borderWidth: 2,
  }],
}))
const reportChartOptions: ChartOptions<'pie'> = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: true } } }
const pageSizeOptions = [10, 25, 50, 100].map((value) => ({ label: `${value} per page`, value }))

async function loadRequests() {
  requestController?.abort()
  const current = new AbortController()
  requestController = current
  loading.value = true
  error.value = ''
  try {
    const result = await getRequests({ page: page.value, pageSize: pageSize.value, customerName: filter.customerName || undefined, phoneNumber: filter.phoneNumber || undefined, phoneModel: filter.phoneModel || undefined, requestNumber: filter.requestNumber || undefined }, current.signal)
    requests.value = result.data ?? []
    total.value = result.total ?? 0
  } catch (loadError) {
    if (!axios.isCancel(loadError)) error.value = 'Could not load requests.'
  } finally {
    if (requestController === current) loading.value = false
  }
}

async function loadReports() {
  reportController?.abort()
  const current = new AbortController()
  reportController = current
  reportLoading.value = true
  reportError.value = ''
  try {
    reports.value = reportTab.value === 'weekly' ? await getCurrentWeeklyRequestReport(current.signal) : await getCurrentRequestReport(current.signal)
  } catch (loadError) {
    if (!axios.isCancel(loadError)) reportError.value = 'Could not load request reports.'
  } finally {
    if (reportController === current) reportLoading.value = false
  }
}

watch([page, pageSize], loadRequests, { immediate: true })
watch(reportTab, loadReports)
onMounted(loadReports)
onBeforeUnmount(() => { requestController?.abort(); reportController?.abort() })
function applyFilters() { page.value = 1; loadRequests() }
function clearFilters() { Object.assign(filter, { customerName: '', phoneNumber: '', phoneModel: '', requestNumber: '' }); applyFilters() }
function openView(record: RequestRecord) { selected.value = record; viewOpen.value = true }
function openEdit(record: RequestRecord) { selected.value = record; editOpen.value = true }
function openLabel(record: RequestRecord) { selected.value = record; labelOpen.value = true }
async function remove(record: RequestRecord) {
  const id = record.requestId ?? record.id
  if (id == null || !window.confirm('Delete this request?')) return
  try { await removeRequest(id); await loadRequests(); toast.add({ title: 'Request deleted', color: 'success' }) }
  catch (deleteError) {
    const message = axios.isAxiosError(deleteError) ? deleteError.response?.data?.message ?? deleteError.message : (deleteError as Error).message
    toast.add({ title: 'Could not delete request', description: String(message), color: 'error' })
  }
}
function money(value?: number) { return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(Number(value || 0)) }
</script>

<template>
  <section class="mobile-page-shell flex h-[calc(100dvh-6rem)] min-h-0 w-full min-w-0 max-w-full flex-col gap-4">
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div><h1 class="text-xl font-semibold">Requests</h1><p class="mt-1 text-sm text-muted">{{ total }} request records</p></div>
      <div class="flex items-center gap-2"><UButton icon="i-lucide-refresh-cw" color="neutral" variant="outline" aria-label="Refresh requests" :loading="loading" @click="loadRequests" /><UButton label="Add request" icon="i-lucide-user-round-plus" color="neutral" variant="outline" @click="requestAddOpen = true" /></div>
    </header>
    <UAlert v-if="error" class="shrink-0" color="error" variant="subtle" :title="error" />
    <form class="flex shrink-0 flex-wrap items-end gap-3" @submit.prevent="applyFilters">
      <UFormField label="Customer name"><UInput v-model="filter.customerName" placeholder="Search name" /></UFormField>
      <UFormField label="Phone number"><UInput v-model="filter.phoneNumber" placeholder="Search phone" /></UFormField>
      <UFormField label="Phone model"><UInput v-model="filter.phoneModel" placeholder="Search phone model" /></UFormField>
      <UFormField label="Request number"><UInput v-model="filter.requestNumber" placeholder="Search request number" /></UFormField>
      <UButton type="submit" icon="i-lucide-search" label="Search" color="neutral" variant="outline" /><UButton type="button" icon="i-lucide-x" label="Clear" color="neutral" variant="outline" @click="clearFilters" />
    </form>
    <div class="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
      <aside class="flex min-h-[250px] w-full shrink-0 flex-col rounded-md border border-default bg-default p-3 lg:min-h-0 lg:w-1/4 xl:w-1/5">
        <div class="flex items-start justify-between gap-2"><div class="min-w-0"><h2 class="text-sm font-semibold">Request Reports</h2><div class="mt-2 flex gap-1 rounded-md bg-elevated p-1" role="tablist" aria-label="Request report period"><button type="button" role="tab" :aria-selected="reportTab === 'monthly'" class="rounded px-2 py-1 text-xs transition-colors" :class="reportTab === 'monthly' ? 'bg-default font-semibold shadow-sm' : 'text-muted hover:text-default'" @click="reportTab = 'monthly'">Monthly</button><button type="button" role="tab" :aria-selected="reportTab === 'weekly'" class="rounded px-2 py-1 text-xs transition-colors" :class="reportTab === 'weekly' ? 'bg-default font-semibold shadow-sm' : 'text-muted hover:text-default'" @click="reportTab = 'weekly'">Weekly</button></div><p class="mt-1 text-xs text-muted">{{ reportTotal }} reported issues</p></div><UButton icon="i-lucide-refresh-cw" color="neutral" variant="ghost" size="xs" aria-label="Refresh request reports" :loading="reportLoading" @click="loadReports" /></div>
        <Transition name="report-fade" mode="out-in">
          <div :key="reportTab" class="flex min-h-0 flex-1 flex-col">
            <p v-if="reportError" class="mt-3 text-xs text-red-600">{{ reportError }}</p>
            <p v-else-if="!reportLoading && reports.length === 0" class="mt-3 text-xs text-muted">No report data.</p>
            <template v-else>
              <div class="relative h-44 shrink-0 sm:h-52 lg:h-44">
                <Pie v-if="reports.length" :data="reportChartData" :options="reportChartOptions" />
                <div v-else-if="reportLoading" class="absolute inset-0 flex items-center justify-center">
                  <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
                </div>
              </div>
              <ul class="mt-2 min-h-0 space-y-1 overflow-y-auto text-xs">
                <li v-for="(row, index) in reports" :key="`${row.issues}-${index}`" class="flex items-center justify-between gap-2">
                  <span class="flex min-w-0 items-center gap-2"><span class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: reportPalette[index % reportPalette.length] }" /><span class="truncate" :title="row.issues">{{ row.issues || 'Unspecified' }}</span></span>
                  <span class="shrink-0 tabular-nums text-muted">{{ row.total }}</span>
                </li>
              </ul>
            </template>
          </div>
        </Transition>
      </aside>
      <div class="mobile-data-panel relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border border-default bg-default"><div class="h-full min-h-0 overflow-auto"><table class="w-full min-w-[1050px] text-left text-sm"><thead class="bg-elevated text-xs uppercase text-muted"><tr><th class="px-3 py-2">Request</th><th class="px-3 py-2">Type</th><th class="px-3 py-2">Name</th><th class="px-3 py-2">Phone</th><th class="px-3 py-2">Device</th><th class="px-3 py-2">Brand</th><th class="px-3 py-2">Issues</th><th class="px-3 py-2">Charge</th><th class="px-3 py-2">Actions</th></tr></thead><tbody class="divide-y divide-default"><tr v-for="(record, index) in requests" :key="record.id ?? record.requestNumber ?? index" class="align-top"><td class="px-3 py-3 tabular-nums">{{ record.requestNumber ?? '—' }}</td><td class="px-3 py-3">{{ record.requestType ?? '—' }}</td><td class="px-3 py-3 font-medium">{{ record.customer.customerName }}</td><td class="px-3 py-3">{{ record.customer.phoneNumber }}</td><td class="px-3 py-3 whitespace-nowrap">{{ record.customer.deviceType }} | {{ record.customer.deviceModel }}</td><td class="px-3 py-3">{{ record.customer.brand }}</td><td class="max-w-64 px-3 py-3"><span class="line-clamp-2" :title="record.customer.issues || ''">{{ record.customer.issues || '—' }}</span></td><td class="px-3 py-3 tabular-nums">{{ money(record.serviceCharge) }}</td><td class="px-3 py-3"><div class="flex items-center gap-1"><UButton icon="i-lucide-user-round" color="neutral" variant="outline" aria-label="View request" @click="openView(record)" /><UButton icon="i-lucide-pencil" color="neutral" variant="outline" aria-label="Edit request" @click="openEdit(record)" /><UButton icon="i-lucide-printer" color="neutral" variant="outline" aria-label="Print request label" @click="openLabel(record)" /><UButton icon="i-lucide-trash-2" color="error" variant="outline" aria-label="Remove request" @click="remove(record)" /></div></td></tr><tr v-if="!loading && !requests.length"><td colspan="9" class="px-3 py-10 text-center text-muted">No requests found.</td></tr></tbody></table></div><div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-default/70"><UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" /></div></div>
    </div>
    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm text-muted"><div class="flex items-center gap-2"><span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span><USelect v-model="pageSize" :items="pageSizeOptions" value-key="value" class="w-36" /></div><UPagination v-model:page="page" color="neutral" active-color="neutral" :items-per-page="pageSize" :total="total" /></footer>
    <CustomerViewPopUp v-model:open="viewOpen" :customer="selected" /><GeneralEditPopUp v-model:open="editOpen" :customer="selected" resource="request" @saved="loadRequests" /><CustomerLabelPrintPopUp v-model:open="labelOpen" :customer="selected" /><RequestAddPopUp v-model:open="requestAddOpen" @saved="loadRequests" />
  </section>
</template>
