<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ArcElement, Chart as ChartJS, Legend, Tooltip, type ChartData, type ChartOptions } from 'chart.js'
import { Pie } from 'vue-chartjs'
import axios from 'axios'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import { getRequests, addRequest, removeRequest, getCurrentRequestReport, getCurrentWeeklyRequestReport, type AddRequest, type RequestRecord } from '@/api/requestApi'
import type { GeneralCustomerReport } from '@/api/generalCustomerApi'
import { useBrands } from '@/composables/useBrands'
import GeneralEditPopUp from '@/components/GeneralEditPopUp.vue'
import CustomerViewPopUp from '@/components/CustomerViewPopUp.vue'
import CustomerLabelPrintPopUp from '@/components/CustomerLabelPrintPopUp.vue'
import RequestAddPopUp from '@/components/RequestAddPopUp.vue'
import { generalCustomerDeviceTypes } from '@/constants/generalCustomer'

const toast = useToast()
ChartJS.register(ArcElement, Tooltip, Legend)
const { brands, loadBrands } = useBrands()
const requests = ref<RequestRecord[]>([])
const reports = ref<GeneralCustomerReport[]>([])
const reportTab = ref<'monthly' | 'weekly'>('monthly')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const loading = ref(false)
const reportLoading = ref(false)
const error = ref('')
const filter = reactive({ customerName: '', phoneNumber: '', phoneModel: '', requestNumber: '' })
const form = reactive({ requestType: '', requestNumber: '', customerName: '', phoneNumber: '', deviceType: '', deviceModel: '', brand: '', issues: '', serviceCharge: 0 })
const addOpen = ref(false)
const requestAddOpen = ref(false)
const editOpen = ref(false)
const viewOpen = ref(false)
const labelOpen = ref(false)
const selected = ref<RequestRecord | null>(null)
const creating = ref(false)
let requestController: AbortController | null = null
let reportController: AbortController | null = null
const brandsList = computed(() => brands.value.map((brand) => brand.name))
const rangeStart = computed(() => total.value ? (page.value - 1) * pageSize.value + 1 : 0)
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))
const reportTotal = computed(() => reports.value.reduce((sum, row) => sum + Number(row.total || 0), 0))
const reportPalette = ['#d44a3a', '#168c83', '#e2a72e', '#3574b8', '#659b4b', '#b75c91']
const reportChartData = computed<ChartData<'pie', number[], string>>(() => ({
  labels: reports.value.map((row) => row.issues || 'Unspecified'),
  datasets: [{
    data: reports.value.map((row) => Number(row.total) || 0),
    backgroundColor: reports.value.map((_, index) => reportPalette[index % reportPalette.length]),
    borderColor: '#fff',
    borderWidth: 2,
  }],
}))
const reportChartOptions: ChartOptions<'pie'> = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
const pageSizes = [10, 25, 50, 100].map((value) => ({ label: `${value} per page`, value }))
const validationMessages = computed(() => {
  const messages: string[] = []
  if (!form.requestType.trim()) messages.push('Enter a request type.')
  if (!form.customerName.trim()) messages.push('Enter a customer name.')
  if (!form.phoneNumber.trim()) messages.push('Enter a phone number.')
  if (!form.deviceType.trim()) messages.push('Select a device type.')
  if (!form.deviceModel.trim()) messages.push('Enter a device model.')
  if (!form.brand.trim()) messages.push('Select a brand.')
  if (!form.issues.trim()) messages.push('Enter the repair issues.')
  if (Number(form.serviceCharge) < 0) messages.push('Service charge cannot be negative.')
  if (form.requestNumber && (!Number.isInteger(Number(form.requestNumber)) || Number(form.requestNumber) < 0)) messages.push('Request number must be a positive whole number.')
  return messages
})

async function loadRequests() {
  requestController?.abort(); const current = new AbortController(); requestController = current; loading.value = true; error.value = ''
  try { const result = await getRequests({ page: page.value, pageSize: pageSize.value, customerName: filter.customerName || undefined, phoneNumber: filter.phoneNumber || undefined, phoneModel: filter.phoneModel || undefined, requestNumber: filter.requestNumber || undefined }, current.signal); requests.value = result.data ?? []; total.value = result.total ?? 0 }
  catch (loadError) { if (!axios.isCancel(loadError)) error.value = 'Could not load requests.' }
  finally { if (requestController === current) loading.value = false }
}
async function loadReports() {
  reportController?.abort(); const current = new AbortController(); reportController = current; reportLoading.value = true
  try { reports.value = reportTab.value === 'weekly' ? await getCurrentWeeklyRequestReport(current.signal) : await getCurrentRequestReport(current.signal) }
  catch (loadError) { if (!axios.isCancel(loadError)) error.value = 'Could not load request reports.' }
  finally { if (reportController === current) reportLoading.value = false }
}
watch([page, pageSize], loadRequests, { immediate: true }); watch(reportTab, loadReports)
onMounted(() => { loadBrands(); loadReports() }); onBeforeUnmount(() => { requestController?.abort(); reportController?.abort() })
function resetForm() { Object.assign(form, { requestType: '', requestNumber: '', customerName: '', phoneNumber: '', deviceType: '', deviceModel: '', brand: '', issues: '', serviceCharge: 0 }) }
function applyFilters() { page.value = 1; loadRequests() }
function openView(record: RequestRecord) { selected.value = record; viewOpen.value = true }
function openEdit(record: RequestRecord) { selected.value = record; editOpen.value = true }
function openLabel(record: RequestRecord) { selected.value = record; labelOpen.value = true }
async function create() {
  if (creating.value || validationMessages.value.length) {
    if (validationMessages.value.length) toast.add({ title: 'Check the request details', description: validationMessages.value.join(' '), color: 'error' })
    return
  }
  creating.value = true
  const payload: AddRequest = { requestType: form.requestType.trim(), ...(form.requestNumber ? { requestNumber: Number(form.requestNumber) } : {}), serviceCharge: Number(form.serviceCharge), customer: { customerName: form.customerName.trim(), phoneNumber: form.phoneNumber.trim(), deviceType: form.deviceType.trim(), deviceModel: form.deviceModel.trim(), brand: form.brand.trim(), issues: form.issues.trim() } }
  try { await addRequest(payload); addOpen.value = false; resetForm(); toast.add({ title: 'Request added', color: 'success' }); await loadRequests() }
  catch { toast.add({ title: 'Could not add request', color: 'error' }) }
  finally { creating.value = false }
}
async function remove(record: RequestRecord) {
  const id = record.requestId ?? record.id
  if (id == null || !window.confirm('Delete this request?')) return
  try {
    await removeRequest(id)
    await loadRequests()
    toast.add({ title: 'Request deleted', color: 'success' })
  } catch (deleteError) {
    const message = axios.isAxiosError(deleteError)
      ? deleteError.response?.data?.message ?? deleteError.message
      : (deleteError as Error).message
    toast.add({ title: 'Could not delete request', description: String(message), color: 'error' })
  }
}
function money(value?: number) { return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(Number(value || 0)) }
</script>

<template>
  <section class="flex h-[calc(100dvh-6rem)] min-h-0 flex-col gap-4">
    <header class="flex shrink-0 items-center justify-between gap-3"><div><h1 class="text-xl font-semibold">Requests</h1><p class="text-sm text-muted">{{ total }} request records</p></div><UButton label="Add request" icon="i-lucide-plus" color="neutral" variant="outline" @click="requestAddOpen = true" /></header>
    <form class="flex shrink-0 flex-wrap items-end gap-3" @submit.prevent="applyFilters"><UFormField label="Customer name"><UInput v-model="filter.customerName" /></UFormField><UFormField label="Phone number"><UInput v-model="filter.phoneNumber" /></UFormField><UFormField label="Phone model"><UInput v-model="filter.phoneModel" /></UFormField><UFormField label="Request number"><UInput v-model="filter.requestNumber" /></UFormField><UButton type="submit" label="Search" icon="i-lucide-search" color="neutral" variant="outline" /></form>
    <UAlert v-if="error" color="error" variant="subtle" :title="error" />
    <div class="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row"><aside class="w-full shrink-0 rounded-md border border-default bg-default p-3 lg:w-1/5"><div class="flex items-center justify-between"><div><h2 class="text-sm font-semibold">Request reports</h2><p class="text-xs text-muted">{{ reportTotal }} reported issues</p></div><UButton icon="i-lucide-refresh-cw" size="xs" color="neutral" variant="ghost" @click="loadReports" /></div><div class="mt-2 flex gap-1"><UButton class="flex-1" size="xs" color="neutral" :variant="reportTab === 'monthly' ? 'solid' : 'ghost'" label="Monthly" @click="reportTab = 'monthly'" /><UButton class="flex-1" size="xs" color="neutral" :variant="reportTab === 'weekly' ? 'solid' : 'ghost'" label="Weekly" @click="reportTab = 'weekly'" /></div><p v-if="reportLoading" class="py-10 text-center text-sm text-muted">Loading…</p><div v-else class="mt-3 h-56"><Pie v-if="reports.length" :key="reportTab" :data="reportChartData" :options="reportChartOptions" /><p v-else class="text-xs text-muted">No report data.</p></div></aside><div class="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border border-default bg-default"><div class="h-full overflow-auto"><table class="w-full min-w-[1050px] text-left text-sm"><thead class="bg-elevated text-xs uppercase text-muted"><tr><th class="p-3">Request</th><th class="p-3">Type</th><th class="p-3">Name</th><th class="p-3">Phone</th><th class="p-3">Device</th><th class="p-3">Brand</th><th class="p-3">Issues</th><th class="p-3">Charge</th><th class="p-3">Actions</th></tr></thead><tbody class="divide-y divide-default"><tr v-for="(record, index) in requests" :key="record.id ?? record.requestNumber ?? index"><td class="p-3">{{ record.requestNumber ?? '—' }}</td><td class="p-3">{{ record.requestType ?? '—' }}</td><td class="p-3 font-medium">{{ record.customer.customerName }}</td><td class="p-3">{{ record.customer.phoneNumber }}</td><td class="p-3">{{ record.customer.deviceModel }}</td><td class="p-3">{{ record.customer.brand }}</td><td class="p-3">{{ record.customer.issues || '—' }}</td><td class="p-3">{{ money(record.serviceCharge) }}</td><td class="p-3"><div class="flex gap-1"><UButton icon="i-lucide-eye" color="neutral" variant="outline" @click="openView(record)" /><UButton icon="i-lucide-pencil" color="neutral" variant="outline" @click="openEdit(record)" /><UButton icon="i-lucide-printer" color="neutral" variant="outline" @click="openLabel(record)" /><UButton icon="i-lucide-trash-2" color="error" variant="outline" @click="remove(record)" /></div></td></tr><tr v-if="!loading && !requests.length"><td colspan="9" class="p-10 text-center text-muted">No requests found.</td></tr></tbody></table></div><div v-if="loading" class="absolute inset-0 grid place-items-center bg-default/70">Loading…</div></div></div>
    <footer class="flex shrink-0 items-center justify-between text-sm text-muted"><div class="flex items-center gap-2"><span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span><USelect v-model="pageSize" :items="pageSizes" value-key="value" class="w-36" /></div><UPagination v-model:page="page" color="neutral" active-color="neutral" :items-per-page="pageSize" :total="total" /></footer>
    <USlideover v-model:open="addOpen" side="right" title="Add request"><template #body><form class="space-y-4" @submit.prevent="create"><UFormField label="Request type" required><UInput v-model="form.requestType" required /></UFormField><UFormField label="Request number"><UInput v-model="form.requestNumber" type="number" /></UFormField><UFormField label="Customer name" required><UInput v-model="form.customerName" required /></UFormField><UFormField label="Phone number" required><UInput v-model="form.phoneNumber" required /></UFormField><UFormField label="Device type" required><USelect v-model="form.deviceType" :items="generalCustomerDeviceTypes" required /></UFormField><UFormField label="Device model" required><UInput v-model="form.deviceModel" required /></UFormField><UFormField label="Brand" required><USelect v-model="form.brand" :items="brandsList" required /></UFormField><UFormField label="Issues" required><UTextarea v-model="form.issues" required /></UFormField><UFormField label="Service charge" required><UInput v-model.number="form.serviceCharge" type="number" min="0" required /></UFormField><UButton type="submit" label="Add request" :loading="creating" /></form></template></USlideover>
    <CustomerViewPopUp v-model:open="viewOpen" :customer="selected" /><GeneralEditPopUp v-model:open="editOpen" :customer="selected" resource="request" @saved="loadRequests" /><CustomerLabelPrintPopUp v-model:open="labelOpen" :customer="selected" /><RequestAddPopUp v-model:open="requestAddOpen" @saved="loadRequests" />
  </section>
</template>
