<script setup lang="ts">
import {
  ArcElement,
  Chart as ChartJS,
  Legend,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import { Pie } from 'vue-chartjs'
import {
  addGeneralCustomer,
  getCurrentGeneralReport,
  getGeneralCustomers,
  removeGeneralCustomer,
  type ContactHistory,
  type GeneralCustomerReport,
  type GeneralCustomer,
  type PaymentHistory,
} from '@/api/generalCustomerApi'
import GeneralEditPopUp from '@/components/GeneralEditPopUp.vue'
import {
  commonGeneralCustomerIssues,
  generalCustomerBrands,
  generalCustomerDeviceTypes,
} from '@/constants/generalCustomer'
import axios from 'axios'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'

ChartJS.register(ArcElement, Tooltip, Legend)

const toast = useToast()
const customers = ref<GeneralCustomer[]>([])
const reportRows = ref<GeneralCustomerReport[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const customerNameFilter = ref('')
const phoneNumberFilter = ref('')
const appliedCustomerName = ref('')
const appliedPhoneNumber = ref('')
const loading = ref(false)
const error = ref('')
const addOpen = ref(false)
const editOpen = ref(false)
const selectedCustomer = ref<GeneralCustomer | null>(null)
const deleteOpen = ref(false)
const customerToDelete = ref<GeneralCustomer | null>(null)
const creating = ref(false)
const deleting = ref(false)
const reportLoading = ref(false)
const reportError = ref('')
let controller: AbortController | null = null
let reportController: AbortController | null = null

const reportPalette = [
  '#d44a3a',
  '#168c83',
  '#e2a72e',
  '#3574b8',
  '#659b4b',
  '#b75c91',
  '#6c6d9d',
  '#7d6a53',
]
const reportChartData = computed<ChartData<'pie', number[], string>>(() => ({
  labels: reportRows.value.map((row) => row.issues || 'Unspecified'),
  datasets: [
    {
      data: reportRows.value.map((row) => Number(row.total) || 0),
      backgroundColor: reportRows.value.map(
        (_, index) => reportPalette[index % reportPalette.length],
      ),
      borderColor: '#ffffff',
      borderWidth: 2,
    },
  ],
}))
const reportChartOptions: ChartOptions<'pie'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: { enabled: true },
  },
}
const reportTotal = computed(() =>
  reportRows.value.reduce((sum, row) => sum + (Number(row.total) || 0), 0),
)

const pageSizeOptions = [10, 25, 50, 100].map((value) => ({
  label: `${value} per page`,
  value,
}))
const brandOptions = generalCustomerBrands
const deviceTypeOptions = generalCustomerDeviceTypes
const issueTags = commonGeneralCustomerIssues
const rangeStart = computed(() => (total.value ? (page.value - 1) * pageSize.value + 1 : 0))
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))

const newPayment = (): PaymentHistory & { payedDate: string } => ({ deposit: 0, payedDate: '' })
const newContact = (): ContactHistory & { contactDate: string } => ({ notes: '', contactDate: '' })

function appendIssueTag(tag: string) {
  const issues = form.issues
    .split(',')
    .map((issue) => issue.trim())
    .filter(Boolean)
  if (issues.some((issue) => issue.toLowerCase() === tag.toLowerCase())) return
  form.issues = [...issues, tag].join(', ')
}

const form = reactive({
  jobNumber: '',
  customerName: '',
  phoneNumber: '',
  deviceType: '',
  deviceModel: '',
  brand: '',
  issues: '',
  pickedDates: '',
  pickedUp: false,
  serviceCharge: 0,
  paymentHistories: [] as (PaymentHistory & { payedDate: string })[],
  contactHistories: [] as (ContactHistory & { contactDate: string })[],
})

async function loadCustomers() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''

  try {
    const result = await getGeneralCustomers(
      {
        page: page.value,
        pageSize: pageSize.value,
        customerName: appliedCustomerName.value || undefined,
        phoneNumber: appliedPhoneNumber.value || undefined,
      },
      current.signal,
    )
    customers.value = result.data ?? []
    total.value = result.total ?? 0
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    error.value = 'Could not load customers.'
  } finally {
    if (controller === current) loading.value = false
  }
}

async function loadCurrentGeneralReport() {
  reportController?.abort()
  const current = new AbortController()
  reportController = current
  reportLoading.value = true
  reportError.value = ''

  try {
    reportRows.value = await getCurrentGeneralReport(current.signal)
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    reportError.value = 'Could not load general reports.'
  } finally {
    if (reportController === current) reportLoading.value = false
  }
}

watch([page, pageSize, appliedCustomerName, appliedPhoneNumber], loadCustomers, {
  immediate: true,
})

onMounted(loadCurrentGeneralReport)

onBeforeUnmount(() => {
  controller?.abort()
  reportController?.abort()
})

function formatDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatDateOnly(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function formatMoney(value?: number) {
  return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(value ?? 0)
}

function warrantyEndDate(record: GeneralCustomer) {
  if (!record.customer.pickedUp || !record.customer.pickedDates) return null
  const pickupDate = new Date(record.customer.pickedDates)
  if (Number.isNaN(pickupDate.getTime())) return null

  const day = pickupDate.getDate()
  const endDate = new Date(pickupDate)
  endDate.setDate(1)
  endDate.setMonth(endDate.getMonth() + 1)
  const lastDay = new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0).getDate()
  endDate.setDate(Math.min(day, lastDay))
  return endDate
}

function warrantyLabel(record: GeneralCustomer) {
  if (!record.customer.pickedUp) return 'Starts at pickup'
  const endDate = warrantyEndDate(record)
  if (!endDate) return 'Pickup date unavailable'

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const warrantyEnd = new Date(endDate)
  warrantyEnd.setHours(0, 0, 0, 0)
  const date = new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(endDate)
  return `${warrantyEnd >= today ? 'Until' : 'Ended'} ${date}`
}

function openCustomerEditor(record: GeneralCustomer) {
  selectedCustomer.value = record
  editOpen.value = true
}

function requestCustomerDeletion(record: GeneralCustomer) {
  customerToDelete.value = record
  deleteOpen.value = true
}

async function confirmCustomerDeletion() {
  const generalId = customerToDelete.value?.generalId ?? customerToDelete.value?.id
  if (generalId == null || deleting.value) return

  deleting.value = true
  try {
    await removeGeneralCustomer(generalId)
    toast.add({ title: 'Customer deleted', color: 'success' })
    deleteOpen.value = false
    customerToDelete.value = null

    if (customers.value.length === 1 && page.value > 1) {
      page.value -= 1
    } else {
      await loadCustomers()
    }
  } catch (deleteError) {
    const message = axios.isAxiosError(deleteError)
      ? (deleteError.response?.data?.message ?? deleteError.message)
      : (deleteError as Error).message
    toast.add({ title: 'Could not delete customer', description: String(message), color: 'error' })
  } finally {
    deleting.value = false
  }
}

function resetForm() {
  form.jobNumber = ''
  form.customerName = ''
  form.phoneNumber = ''
  form.deviceType = ''
  form.deviceModel = ''
  form.brand = ''
  form.issues = ''
  form.pickedDates = ''
  form.pickedUp = false
  form.serviceCharge = 0
  form.paymentHistories = []
  form.contactHistories = []
}

function applyFilters() {
  appliedCustomerName.value = customerNameFilter.value.trim()
  appliedPhoneNumber.value = phoneNumberFilter.value.trim()
  page.value = 1
}

function clearFilters() {
  customerNameFilter.value = ''
  phoneNumberFilter.value = ''
  applyFilters()
}

async function createCustomer() {
  if (creating.value) return
  creating.value = true

  try {
    await addGeneralCustomer({
      ...(form.jobNumber ? { jobNumber: Number(form.jobNumber) } : {}),
      customer: {
        customerName: form.customerName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        deviceType: form.deviceType.trim(),
        deviceModel: form.deviceModel.trim(),
        brand: form.brand.trim(),
        issues: form.issues.trim(),
        ...(form.pickedDates ? { pickedDates: new Date(form.pickedDates).toISOString() } : {}),
        pickedUp: form.pickedUp,
        ...(form.paymentHistories.length
          ? {
              paymentHistories: form.paymentHistories.map((payment) => ({
                deposit: Number(payment.deposit),
                ...(payment.payedDate
                  ? { payedDate: new Date(payment.payedDate).toISOString() }
                  : {}),
              })),
            }
          : {}),
      },
      serviceCharge: Number(form.serviceCharge),
      ...(form.contactHistories.length
        ? {
            contactHistories: form.contactHistories.map((contact) => ({
              notes: contact.notes.trim(),
              ...(contact.contactDate
                ? { contactDate: new Date(contact.contactDate).toISOString() }
                : {}),
            })),
          }
        : {}),
    })

    toast.add({ title: 'Customer added', color: 'success' })
    resetForm()
    page.value = 1
    await loadCustomers()
  } catch (createError) {
    const message = axios.isAxiosError(createError)
      ? (createError.response?.data?.message ?? createError.message)
      : (createError as Error).message
    toast.add({ title: 'Could not add customer', description: String(message), color: 'error' })
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <section class="flex h-[calc(100dvh-6rem)] min-h-0 flex-col gap-4">
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold">General customers</h1>
        <p class="mt-1 text-sm text-muted">{{ total }} customer records</p>
      </div>
      <UButton
        icon="i-lucide-user-round-plus"
        label="Add customer"
        @click="addOpen = true"
        color="neutral"
        variant="outline"
      />
    </header>

    <UAlert v-if="error" class="shrink-0" color="error" variant="subtle" :title="error" />

    <form class="flex shrink-0 flex-wrap items-end gap-3" @submit.prevent="applyFilters">
      <UFormField label="Customer name">
        <UInput v-model="customerNameFilter" placeholder="Search name" />
      </UFormField>
      <UFormField label="Phone number">
        <UInput v-model="phoneNumberFilter" placeholder="Search phone" />
      </UFormField>
      <UButton
        type="submit"
        icon="i-lucide-search"
        label="Search"
        color="neutral"
        variant="outline"
      />
      <UButton
        type="button"
        icon="i-lucide-x"
        label="Clear"
        color="neutral"
        variant="outline"
        @click="clearFilters"
      />
    </form>

    <div class="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
      <aside
        class="flex min-h-[250px] w-full shrink-0 flex-col rounded-md border border-default bg-default p-3 lg:min-h-0 lg:w-1/5"
      >
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-sm font-semibold">General Reports</h2>
            <p class="mt-1 text-xs text-muted">{{ reportTotal }} reported issues</p>
          </div>
          <UButton
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="ghost"
            size="xs"
            aria-label="Refresh general reports"
            :loading="reportLoading"
            @click="loadCurrentGeneralReport"
          />
        </div>

        <p v-if="reportError" class="mt-3 text-xs text-red-600">{{ reportError }}</p>
        <p v-else-if="!reportLoading && reportRows.length === 0" class="mt-3 text-xs text-muted">
          No report data.
        </p>
        <div v-else class="flex min-h-0 flex-1 flex-col">
          <div class="relative h-44 shrink-0 sm:h-52 lg:h-44">
            <Pie v-if="reportRows.length" :data="reportChartData" :options="reportChartOptions" />
            <div
              v-else-if="reportLoading"
              class="absolute inset-0 flex items-center justify-center"
            >
              <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
            </div>
          </div>
          <ul class="mt-2 min-h-0 space-y-1 overflow-y-auto text-xs">
            <li
              v-for="(row, index) in reportRows"
              :key="`${row.issues}-${index}`"
              class="flex items-center justify-between gap-2"
            >
              <span class="flex min-w-0 items-center gap-2">
                <span
                  class="size-2.5 shrink-0 rounded-full"
                  :style="{ backgroundColor: reportPalette[index % reportPalette.length] }"
                />
                <span class="truncate" :title="row.issues">{{ row.issues || 'Unspecified' }}</span>
              </span>
              <span class="shrink-0 tabular-nums text-muted">{{ row.total }}</span>
            </li>
          </ul>
        </div>
      </aside>

      <div
        class="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border border-default bg-default"
      >
        <div class="h-full min-h-0 overflow-auto">
          <table class="w-full min-w-[1200px] text-left text-sm">
            <thead class="bg-elevated text-xs uppercase text-muted">
              <tr>
                <th class="px-3 py-2">Job</th>
                <th class="px-3 py-2">Created</th>
                <th class="px-3 py-2">Name</th>
                <th class="px-3 py-2">Phone number</th>
                <th class="px-3 py-2">Service charge</th>
                <th class="px-3 py-2">Warranty ends</th>
                <th class="px-3 py-2">Device</th>
                <th class="px-3 py-2">Brand</th>
                <th class="px-3 py-2">Issues</th>
                <th class="px-3 py-2">Payments</th>
                <th class="px-3 py-2">Contacts</th>
                <th class="px-3 py-2">All properties</th>
                <th class="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <template
                v-for="(record, index) in customers"
                :key="record.id ?? record.generalId ?? index"
              >
                <tr class="align-top">
                  <td class="px-3 py-3 tabular-nums">{{ record.jobNumber ?? '—' }}</td>
                  <td class="px-3 py-3 text-xs">
                    {{
                      formatDateOnly(
                        record.createdDate ?? record.createdTime ?? record.customer.createdTime,
                      )
                    }}
                  </td>
                  <td class="px-3 py-3 font-medium">{{ record.customer.customerName }}</td>
                  <td class="px-3 py-3">{{ record.customer.phoneNumber }}</td>
                  <td class="px-3 py-3 tabular-nums">{{ formatMoney(record.serviceCharge) }}</td>
                  <td class="px-3 py-3 text-xs">{{ warrantyLabel(record) }}</td>
                  <td class="px-3 py-3">
                    <div>{{ record.customer.deviceType }}</div>
                    <div class="text-xs text-muted">{{ record.customer.deviceModel }}</div>
                  </td>
                  <td class="px-3 py-3">{{ record.customer.brand }}</td>
                  <td class="max-w-64 px-3 py-3">
                    <span class="line-clamp-2" :title="record.customer.issues || ''">
                      {{ record.customer.issues || '—' }}
                    </span>
                  </td>
                  <td class="px-3 py-3">
                    <div>{{ record.customer.paymentHistories?.length ?? 0 }} payment(s)</div>
                    <div class="text-xs text-muted">
                      {{
                        formatMoney(
                          record.customer.paymentHistories?.reduce(
                            (sum, item) => sum + Number(item.deposit || 0),
                            0,
                          ),
                        )
                      }}
                    </div>
                  </td>
                  <td class="px-3 py-3">{{ record.contactHistories?.length ?? 0 }} contact(s)</td>
                  <td class="px-3 py-3">
                    <details>
                      <summary class="w-fit cursor-pointer text-primary">View details</summary>
                      <div
                        class="mt-3 grid gap-3 whitespace-normal text-xs sm:grid-cols-2 xl:grid-cols-3"
                      >
                        <div class="space-y-1">
                          <h3 class="font-semibold">Record</h3>
                          <p>General ID: {{ record.generalId ?? record.id ?? '—' }}</p>
                          <p>Job number: {{ record.jobNumber ?? '—' }}</p>
                          <p>
                            Created:
                            {{
                              formatDateOnly(
                                record.createdDate ??
                                  record.createdTime ??
                                  record.customer.createdTime,
                              )
                            }}
                          </p>
                          <p>Service charge: {{ formatMoney(record.serviceCharge) }}</p>
                        </div>
                        <div class="space-y-1">
                          <h3 class="font-semibold">Customer</h3>
                          <p>Name: {{ record.customer.customerName }}</p>
                          <p>Phone: {{ record.customer.phoneNumber }}</p>
                          <p>Device type: {{ record.customer.deviceType }}</p>
                          <p>Device model: {{ record.customer.deviceModel }}</p>
                          <p>Brand: {{ record.customer.brand }}</p>
                          <p>Issues: {{ record.customer.issues || '—' }}</p>
                          <p>Picked date: {{ formatDate(record.customer.pickedDates) }}</p>
                          <p>Picked up: {{ record.customer.pickedUp ? 'Yes' : 'No' }}</p>
                          <p>Warranty: {{ warrantyLabel(record) }}</p>
                        </div>
                        <div class="space-y-1">
                          <h3 class="font-semibold">Payment histories</h3>
                          <p v-if="!record.customer.paymentHistories?.length">None</p>
                          <p
                            v-for="(payment, paymentIndex) in record.customer.paymentHistories"
                            :key="paymentIndex"
                          >
                            {{ formatMoney(payment.deposit) }} · {{ formatDate(payment.payedDate) }}
                          </p>
                        </div>
                        <div class="space-y-1 sm:col-span-2 xl:col-span-3">
                          <h3 class="font-semibold">Contact histories</h3>
                          <p v-if="!record.contactHistories?.length">None</p>
                          <p
                            v-for="(contact, contactIndex) in record.contactHistories"
                            :key="contactIndex"
                          >
                            {{ formatDate(contact.contactDate) }} · {{ contact.notes }}
                          </p>
                        </div>
                      </div>
                    </details>
                  </td>
                  <td class="px-3 py-3">
                    <div class="flex items-center gap-1">
                      <UButton
                        icon="i-lucide-pencil"
                        color="neutral"
                        variant="outline"
                        aria-label="Edit customer"
                        :disabled="record.generalId == null && record.id == null"
                        @click="openCustomerEditor(record)"
                      />
                      <UButton
                        icon="i-lucide-trash-2"
                        color="error"
                        variant="outline"
                        aria-label="Remove customer"
                        :disabled="(record.generalId == null && record.id == null) || deleting"
                        @click="requestCustomerDeletion(record)"
                      />
                    </div>
                  </td>
                </tr>
              </template>
              <tr v-if="!loading && customers.length === 0">
                <td colspan="13" class="px-3 py-10 text-center text-muted">No customers found.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-default/70">
          <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
        </div>
      </div>
    </div>

    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <div class="flex items-center gap-2">
        <span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span>
        <USelect v-model="pageSize" :items="pageSizeOptions" value-key="value" class="w-36" />
      </div>
      <UPagination v-model:page="page" :items-per-page="pageSize" :total="total" />
    </footer>

    <USlideover
      v-model:open="addOpen"
      side="right"
      :dismissible="false"
      title="Add customer"
      description="Enter customer, service, payment, and contact details."
    >
      <template #body>
        <form class="space-y-5" @submit.prevent="createCustomer">
          <section class="space-y-3">
            <h2 class="text-sm font-semibold">Customer details</h2>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <UFormField label="Customer name" required>
                <UInput v-model="form.customerName" required class="w-full" />
              </UFormField>
              <UFormField label="Job number">
                <UInput
                  v-model="form.jobNumber"
                  type="number"
                  min="14352"
                  step="1"
                  class="w-full"
                />
              </UFormField>
            </div>
            <UFormField label="Phone number" required>
              <UInput v-model="form.phoneNumber" required class="w-full" />
            </UFormField>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <UFormField label="Device type" required>
                <USelect
                  v-model="form.deviceType"
                  :items="deviceTypeOptions"
                  placeholder="Select device type"
                  required
                  class="w-full"
                />
              </UFormField>
              <UFormField label="Device model" required>
                <UInput v-model="form.deviceModel" required class="w-full" />
              </UFormField>
              <UFormField label="Brand" required>
                <USelect
                  v-model="form.brand"
                  :items="brandOptions"
                  placeholder="Select brand"
                  required
                  class="w-full"
                />
              </UFormField>
              <div class="space-y-1 sm:col-span-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label for="add-customer-issues" class="text-sm font-medium">Issues</label>
                  <div class="flex flex-wrap gap-1" aria-label="Common issue tags">
                    <UButton
                      v-for="tag in issueTags"
                      :key="tag"
                      :label="tag"
                      type="button"
                      size="xs"
                      color="neutral"
                      variant="outline"
                      @click="appendIssueTag(tag)"
                    />
                  </div>
                </div>
                <UFormField required>
                  <UTextarea
                    id="add-customer-issues"
                    v-model="form.issues"
                    required
                    class="w-full"
                  />
                </UFormField>
              </div>
              <UFormField label="Service charge" required>
                <UInput
                  v-model.number="form.serviceCharge"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  class="w-full"
                />
              </UFormField>
              <UFormField label="Picked date">
                <UInput v-model="form.pickedDates" type="datetime-local" class="w-full" />
              </UFormField>
              <UCheckbox v-model="form.pickedUp" label="Picked up" class="self-end pb-2" />
            </div>
          </section>

          <section class="space-y-3 border-t border-default pt-4">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold">Payment histories</h2>
              <UButton
                type="button"
                size="xs"
                icon="i-lucide-plus"
                label="Add payment"
                color="neutral"
                variant="outline"
                @click="form.paymentHistories.push(newPayment())"
              />
            </div>
            <div
              v-for="(payment, index) in form.paymentHistories"
              :key="index"
              class="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
            >
              <UFormField :label="`Deposit ${index + 1}`">
                <UInput
                  v-model.number="payment.deposit"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full"
                />
              </UFormField>
              <UFormField label="Paid date">
                <UInput v-model="payment.payedDate" type="datetime-local" class="w-full" />
              </UFormField>
              <UButton
                type="button"
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                aria-label="Remove payment"
                @click="form.paymentHistories.splice(index, 1)"
              />
            </div>
          </section>

          <section class="space-y-3 border-t border-default pt-4">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold">Contact histories</h2>
              <UButton
                type="button"
                size="xs"
                icon="i-lucide-plus"
                label="Add contact"
                color="neutral"
                variant="outline"
                @click="form.contactHistories.push(newContact())"
              />
            </div>
            <div
              v-for="(contact, index) in form.contactHistories"
              :key="index"
              class="grid grid-cols-[1fr_auto] items-end gap-2"
            >
              <UFormField :label="`Notes ${index + 1}`" class="min-w-0">
                <UTextarea v-model="contact.notes" required class="w-full" />
              </UFormField>
              <UButton
                type="button"
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                aria-label="Remove contact history"
                @click="form.contactHistories.splice(index, 1)"
              />
              <UFormField label="Contact date" class="col-span-2">
                <UInput v-model="contact.contactDate" type="datetime-local" class="w-full" />
              </UFormField>
            </div>
          </section>
        </form>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            :disabled="creating"
            @click="addOpen = false"
          />
          <UButton
            label="Create customer"
            icon="i-lucide-user-round-plus"
            :loading="creating"
            :disabled="
              creating ||
              !form.customerName.trim() ||
              !form.phoneNumber.trim() ||
              !form.deviceType.trim() ||
              !form.deviceModel.trim() ||
              !form.brand.trim() ||
              !form.issues.trim() ||
              form.serviceCharge < 0 ||
              (form.jobNumber !== '' &&
                (!Number.isInteger(Number(form.jobNumber)) || Number(form.jobNumber) < 14352)) ||
              form.paymentHistories.some((payment) => Number(payment.deposit) < 0) ||
              form.contactHistories.some((contact) => !contact.notes.trim())
            "
            @click="createCustomer"
          />
        </div>
      </template>
    </USlideover>

    <GeneralEditPopUp v-model:open="editOpen" :customer="selectedCustomer" @saved="loadCustomers" />

    <UModal
      v-model:open="deleteOpen"
      :dismissible="!deleting"
      title="Confirm deletion"
      description="Are you sure to delete the customer?"
    >
      <template #body>
        <p>Are you sure to delete the customer?</p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            :disabled="deleting"
            @click="deleteOpen = false"
          />
          <UButton
            label="Confirm"
            color="error"
            icon="i-lucide-trash-2"
            :loading="deleting"
            :disabled="!customerToDelete || deleting"
            @click="confirmCustomerDeletion"
          />
        </div>
      </template>
    </UModal>
  </section>
</template>
