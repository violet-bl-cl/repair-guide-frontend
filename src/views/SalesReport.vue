<script setup lang="ts">
import axios from 'axios'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import SalesLabelPrintPopUp from '@/components/SalesLabelPrintPopUp.vue'
import { sendSalesReport } from '@/api/emailApi'
import {
  addSalesReport,
  getAverageSalePerWeek,
  getSalesReports,
  getTotalSalesPerYear,
  getWeekdayPercentages,
  removeSalesReport,
  updateSalesReport,
  type SalesReport as SalesReportRecord,
  type AverageSalePerWeek,
  type TotalSalesPerYear,
  type WeekdayPercentages,
} from '@/api/salesReportApi'

const toast = useToast()
const rows = ref<SalesReportRecord[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const error = ref('')
const drawerOpen = ref(false)
const viewOpen = ref(false)
const labelOpen = ref(false)
const selectedReport = ref<SalesReportRecord | null>(null)
const downloading = ref(false)
const saving = ref(false)
const emailingReportId = ref<number | null>(null)
const editingId = ref<number | null>(null)
const weeklyAverages = ref<AverageSalePerWeek[]>([])
const yearlyTotals = ref<TotalSalesPerYear[]>([])
const weekdayPercentages = ref<WeekdayPercentages | null>(null)
const analyticsLoading = ref(false)
const analyticsError = ref('')
const latestWeeklyAverage = computed(() =>
  [...weeklyAverages.value]
    .filter((summary) => !Number.isNaN(new Date(summary.weekStart).getTime()))
    .sort((a, b) => new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime())[0],
)
const currentWeekAverage = computed(() => {
  const now = new Date()
  const current = weeklyAverages.value.find((summary) => {
    const start = new Date(summary.weekStart)
    const end = new Date(summary.weekEnd)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false

    // API weekEnd values are often date-only or midnight. Treat the end date as
    // inclusive so a valid week is not hidden after the end timestamp.
    if (/^\d{4}-\d{2}-\d{2}$/.test(summary.weekEnd)) end.setHours(23, 59, 59, 999)
    return now >= start && now <= end
  })

  return current ?? latestWeeklyAverage.value
})
let controller: AbortController | null = null

const form = reactive({
  reportBy: '',
  createdTime: toDateTimeLocal(new Date()),
  efposAmount: '',
  cashAmount: '',
})
const pageSizeOptions = [10, 25, 50, 100].map((value) => ({ label: `${value} per page`, value }))
const rangeStart = computed(() => (total.value ? (page.value - 1) * pageSize.value + 1 : 0))
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))

function toDateTimeLocal(value: Date) {
  const offset = value.getTimezoneOffset()
  return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 16)
}

function recordId(record: SalesReportRecord) {
  return record.salesId ?? record.id
}

function formatMoney(value?: number) {
  return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(Number(value || 0))
}

function formatAnalyticsDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(date)
}

function isFriday(value?: string) {
  if (!value) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && new Intl.DateTimeFormat('en-NZ', { weekday: 'long' }).format(date) === 'Friday'
}

function formatDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(date)
  return `Date: ${datePart} | Day: ${day}`
}

function formatDateTime(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const formatted = formatDate(value)
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
  return `${formatted} | Time: ${time}`
}

function drawReceiptText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign = 'left',
) {
  context.textAlign = align
  context.fillText(text, x, y)
}

async function downloadReceiptPng() {
  const report = selectedReport.value?.report
  if (!report || downloading.value) return

  downloading.value = true
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 1_000
    const context = canvas.getContext('2d')
    if (!context) return

    context.fillStyle = '#f4f1ea'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#ffffff'
    context.fillRect(90, 40, 720, 920)
    context.strokeStyle = '#333333'
    context.setLineDash([8, 8])
    context.lineWidth = 2
    context.strokeRect(90, 40, 720, 920)
    context.setLineDash([])

    context.fillStyle = '#111111'
    context.font = 'bold 30px monospace'
    drawReceiptText(context, 'SALES RECEIPT', 450, 105, 'center')
    context.font = '16px monospace'
    drawReceiptText(context, '21ST CENTURY ELECTRONICS', 450, 138, 'center')

    const line = (y: number) => {
      context.strokeStyle = '#777777'
      context.setLineDash([6, 6])
      context.beginPath()
      context.moveTo(130, y)
      context.lineTo(770, y)
      context.stroke()
      context.setLineDash([])
    }
    const row = (label: string, value: string, y: number) => {
      context.font = '18px monospace'
      drawReceiptText(context, label, 140, y)
      drawReceiptText(context, value, 760, y, 'right')
    }

    line(175)
    row('Report by', report.reportBy, 220)
    row('Created', formatDateTime(report.createdTime), 255)
    row('Edited', formatDateTime(report.editTime), 290)
    line(330)
    row('EFTPOS', formatMoney(Number(report.efpos.amount)), 390)
    row('Cash', formatMoney(Number(report.cash.amount)), 435)
    line(475)
    context.font = 'bold 24px monospace'
    drawReceiptText(context, 'TOTAL', 140, 535)
    drawReceiptText(context, formatMoney(Number(report.total.amount)), 760, 535, 'right')
    context.font = '16px monospace'
    drawReceiptText(context, 'Thank you', 450, 880, 'center')

    const link = document.createElement('a')
    link.download = `sales-receipt-${recordId(selectedReport.value!)}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  } finally {
    downloading.value = false
  }
}

async function loadReports() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''
  try {
    const result = await getSalesReports({ page: page.value, pageSize: pageSize.value }, current.signal)
    rows.value = result.data ?? []
    total.value = Number(result.total ?? 0)
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    error.value = 'Could not load sales reports.'
  } finally {
    if (controller === current) loading.value = false
  }
}

async function loadAnalytics() {
  analyticsLoading.value = true
  analyticsError.value = ''
  try {
    const [weekly, yearly, weekdays] = await Promise.all([
      getAverageSalePerWeek(),
      getTotalSalesPerYear(),
      getWeekdayPercentages(),
    ])
    weeklyAverages.value = weekly ?? []
    yearlyTotals.value = yearly ?? []
    weekdayPercentages.value = weekdays ?? null
  } catch {
    analyticsError.value = 'Could not load sales totals and weekly averages.'
  } finally {
    analyticsLoading.value = false
  }
}

watch([page, pageSize], loadReports, { immediate: true })
onMounted(loadAnalytics)
onBeforeUnmount(() => controller?.abort())

function resetForm() {
  form.reportBy = ''
  form.createdTime = toDateTimeLocal(new Date())
  form.efposAmount = ''
  form.cashAmount = ''
}

function openAdd() {
  editingId.value = null
  resetForm()
  drawerOpen.value = true
}

function openEdit(record: SalesReportRecord) {
  const id = recordId(record)
  if (id == null) return
  editingId.value = id
  form.reportBy = record.report.reportBy
  form.createdTime = toDateTimeLocal(new Date(record.report.createdTime))
  form.efposAmount = record.report.efpos.amount
  form.cashAmount = record.report.cash.amount
  drawerOpen.value = true
}

function openView(record: SalesReportRecord) {
  selectedReport.value = record
  viewOpen.value = true
}

function openLabelPrinter(record: SalesReportRecord | null) {
  if (!record) return
  selectedReport.value = record
  labelOpen.value = true
}

async function saveReport() {
  const efposAmount = Number(form.efposAmount)
  const cashAmount = Number(form.cashAmount)
  if (!form.reportBy.trim() || !form.createdTime || !Number.isFinite(efposAmount) || !Number.isFinite(cashAmount) || efposAmount < 0 || cashAmount < 0 || saving.value) return
  saving.value = true
  const payload = {
    report: {
      reportBy: form.reportBy.trim(),
      createdTime: new Date(form.createdTime).toISOString(),
      efpos: { amount: form.efposAmount },
      cash: { amount: form.cashAmount },
    },
  }
  try {
    if (editingId.value == null) {
      const createdReport = await addSalesReport(payload)
      toast.add({ title: 'Sales report added', color: 'success' })

      const createdSalesId = recordId(createdReport)
      if (createdSalesId == null) {
        toast.add({
          title: 'Sales report was added, but it could not be emailed',
          description: 'The API did not return a sales ID.',
          color: 'warning',
        })
      } else {
        emailingReportId.value = createdSalesId
        try {
          await sendSalesReport(createdSalesId)
          toast.add({ title: 'Sales report emailed', color: 'success' })
        } catch (emailError) {
          const message = axios.isAxiosError(emailError)
            ? (emailError.response?.data?.message ?? emailError.message)
            : 'Request failed'
          toast.add({
            title: 'Sales report was added, but email failed',
            description: String(message),
            color: 'warning',
          })
        } finally {
          emailingReportId.value = null
        }
      }
    } else {
      await updateSalesReport(editingId.value, payload)
      toast.add({ title: 'Sales report updated', color: 'success' })
    }
    drawerOpen.value = false
    await loadReports()
  } catch (saveError) {
    const message = axios.isAxiosError(saveError) ? saveError.response?.data?.message ?? saveError.message : 'Request failed'
    toast.add({ title: 'Could not save sales report', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}

async function deleteReport(record: SalesReportRecord) {
  const id = recordId(record)
  if (id == null || !window.confirm('Delete this sales report?')) return
  try {
    await removeSalesReport(id)
    if (rows.value.length === 1 && page.value > 1) page.value -= 1
    else await loadReports()
    toast.add({ title: 'Sales report deleted', color: 'success' })
  } catch (deleteError) {
    const message = axios.isAxiosError(deleteError) ? deleteError.response?.data?.message ?? deleteError.message : 'Request failed'
    toast.add({ title: 'Could not delete sales report', description: String(message), color: 'error' })
  }
}

async function emailReport(record: SalesReportRecord) {
  const id = recordId(record)
  if (id == null || emailingReportId.value !== null) return

  emailingReportId.value = id
  try {
    await sendSalesReport(id)
    toast.add({ title: 'Sales report emailed', color: 'success' })
  } catch (sendError) {
    const message = axios.isAxiosError(sendError)
      ? (sendError.response?.data?.message ?? sendError.message)
      : 'Request failed'
    toast.add({ title: 'Could not email sales report', description: String(message), color: 'error' })
  } finally {
    emailingReportId.value = null
  }
}
</script>

<template>
  <section class="mobile-page-shell flex h-[calc(100dvh-6rem)] min-h-0 flex-col gap-4">
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold">Sales report</h1>
        <p class="mt-1 text-sm text-muted">Track sales and revenue in one place.</p>
      </div>
      <div class="flex items-center gap-2">
        <UButton icon="i-lucide-refresh-cw" color="neutral" variant="outline" aria-label="Refresh sales reports" :loading="loading" @click="loadReports" />
        <UButton icon="i-lucide-plus" label="Add sales report" @click="openAdd" />
      </div>
    </header>

    <UAlert v-if="error" class="shrink-0" color="error" variant="subtle" :title="error" />
    <UAlert v-if="analyticsError" class="shrink-0" color="error" variant="subtle" :title="analyticsError" />

    <div class="grid shrink-0 gap-3 lg:grid-cols-3">
      <section class="rounded-md border border-default bg-default p-4">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 class="font-semibold">Total sales per year</h2>
            <p class="text-xs text-muted">Annual sales volume and revenue.</p>
          </div>
          <UIcon v-if="analyticsLoading" name="i-lucide-loader-circle" class="size-5 animate-spin text-primary" />
        </div>
        <div v-if="yearlyTotals.length" class="space-y-2">
          <div v-for="summary in yearlyTotals" :key="summary.year" class="flex items-center justify-between border-t border-default pt-2 text-sm">
            <span class="font-medium">{{ summary.year }} <span class="text-muted">({{ summary.salesCount }} sales)</span></span>
            <span class="font-semibold tabular-nums">{{ formatMoney(Number(summary.totalAmount)) }}</span>
          </div>
        </div>
        <p v-else-if="!analyticsLoading" class="text-sm text-muted">No yearly totals available.</p>
      </section>

      <section class="rounded-md border border-default bg-default p-4">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 class="font-semibold">Average sale per week</h2>
            <p class="text-xs text-muted">Weekly date range, total, and average sale.</p>
          </div>
          <UIcon v-if="analyticsLoading" name="i-lucide-loader-circle" class="size-5 animate-spin text-primary" />
        </div>
        <div v-if="currentWeekAverage" class="border-t border-default pt-2 text-sm">
          <div class="flex items-center justify-between gap-3">
            <span class="font-medium">{{ formatAnalyticsDate(currentWeekAverage.weekStart) }} – {{ formatAnalyticsDate(currentWeekAverage.weekEnd) }}</span>
            <span class="text-muted">{{ currentWeekAverage.salesCount }} sales</span>
          </div>
          <div class="mt-1 flex items-center justify-between gap-3 text-xs text-muted">
            <span>Total: {{ formatMoney(Number(currentWeekAverage.totalAmount)) }}</span>
            <span class="font-semibold text-default">Average: {{ formatMoney(Number(currentWeekAverage.averageSale)) }}</span>
          </div>
        </div>
        <p v-else-if="!analyticsLoading" class="text-sm text-muted">No weekly average available.</p>
      </section>

      <section class="rounded-md border border-default bg-default p-4">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 class="font-semibold">Sales by weekday</h2>
            <p class="text-xs text-muted">Weekly sales amount and percentage.</p>
          </div>
          <UIcon v-if="analyticsLoading" name="i-lucide-loader-circle" class="size-5 animate-spin text-primary" />
        </div>
        <div v-if="weekdayPercentages" class="space-y-2 border-t border-default pt-2 text-sm">
          <div class="flex items-center justify-between gap-3">
            <span class="font-medium">Total sales</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(Number(weekdayPercentages.amount ?? weekdayPercentages.Amount)) }}</span>
          </div>
          <div
            v-for="weekday in weekdayPercentages.weekdays"
            :key="weekday.day"
            class="flex items-center justify-between gap-3 text-xs"
          >
            <span>{{ weekday.day }}</span>
            <span class="text-muted">{{ formatMoney(Number(weekday.totalAmount)) }} · {{ weekday.percentage }}%</span>
          </div>
          <div class="border-t border-default pt-2 text-xs">
            <span class="text-muted">Highest selling day: </span>
            <span class="font-semibold">{{ weekdayPercentages.highestSellingDay.day }}</span>
            <span class="text-muted"> ({{ weekdayPercentages.highestSellingDay.percentage }}%)</span>
          </div>
        </div>
        <p v-else-if="!analyticsLoading" class="text-sm text-muted">No weekday sales available.</p>
      </section>
    </div>

    <div class="relative min-h-0 flex-1 overflow-hidden rounded-md border border-default bg-default">
      <div class="h-full overflow-auto">
        <table class="w-full min-w-[820px] text-left text-sm">
          <thead class="bg-elevated text-xs uppercase text-muted"><tr><th class="px-3 py-3">Created</th><th class="px-3 py-3">Report by</th><th class="px-3 py-3">EFTPOS</th><th class="px-3 py-3">Cash</th><th class="px-3 py-3 text-right">Total</th><th class="px-3 py-3">Actions</th></tr></thead>
          <tbody class="divide-y divide-default">
            <tr v-for="(record, index) in rows" :key="recordId(record) ?? index" class="align-top" :class="isFriday(record.report.createdTime) ? 'bg-sky-50 dark:bg-sky-950/30' : undefined">
              <td class="px-3 py-3 whitespace-nowrap">{{ formatDate(record.report.createdTime) }}</td>
              <td class="px-3 py-3 font-medium">{{ record.report.reportBy || '—' }}</td>
              <td class="px-3 py-3 tabular-nums text-neutral-500 dark:text-neutral-400">{{ formatMoney(Number(record.report.efpos.amount)) }}</td>
              <td class="px-3 py-3 tabular-nums text-neutral-500 dark:text-neutral-400">{{ formatMoney(Number(record.report.cash.amount)) }}</td>
              <td class="px-3 py-3 text-right text-base font-bold tabular-nums">{{ formatMoney(Number(record.report.total.amount)) }}</td>
              <td class="px-3 py-3"><div class="flex gap-1"><UButton icon="i-lucide-eye" color="neutral" variant="outline" aria-label="View sales report" @click="openView(record)" /><UButton icon="i-lucide-printer" color="neutral" variant="outline" aria-label="Print sales label" @click="openLabelPrinter(record)" /><UButton icon="i-lucide-mail" color="neutral" variant="outline" aria-label="Email sales report" :loading="emailingReportId === recordId(record)" :disabled="emailingReportId !== null" @click="emailReport(record)" /><UButton icon="i-lucide-pencil" color="neutral" variant="outline" aria-label="Edit sales report" @click="openEdit(record)" /><UButton icon="i-lucide-trash-2" color="error" variant="outline" aria-label="Delete sales report" @click="deleteReport(record)" /></div></td>
            </tr>
            <tr v-if="!loading && rows.length === 0"><td colspan="6" class="px-3 py-12 text-center text-muted">No sales reports found. Add your first report to get started.</td></tr>
          </tbody>
        </table>
      </div>
      <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-default/70"><UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" /></div>
    </div>

    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm text-muted"><div class="flex items-center gap-2"><span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span><USelect v-model="pageSize" :items="pageSizeOptions" value-key="value" class="w-36" /></div><UPagination v-model:page="page" color="neutral" active-color="neutral" :items-per-page="pageSize" :total="total" /></footer>

    <USlideover v-model:open="drawerOpen" side="right" :dismissible="false" :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }" :title="editingId == null ? 'Add sales report' : 'Edit sales report'" description="Enter the details for this sales record.">
      <template #body><form class="space-y-5" @submit.prevent="saveReport"><UFormField label="Report by" required><UInput v-model="form.reportBy" placeholder="Name or username" required class="w-full" /></UFormField><UFormField label="Created time" required><UInput v-model="form.createdTime" type="datetime-local" required class="w-full" /></UFormField><UFormField label="EFTPOS amount" required><UInput v-model="form.efposAmount" type="number" min="0" step="0.01" placeholder="0.00" required class="w-full" /></UFormField><UFormField label="Cash amount" required><UInput v-model="form.cashAmount" type="number" min="0" step="0.01" placeholder="0.00" required class="w-full" /></UFormField><div class="rounded-md bg-elevated p-3 text-sm"><span class="text-muted">Total</span><strong class="ml-2">{{ formatMoney(Number(form.efposAmount || 0) + Number(form.cashAmount || 0)) }}</strong></div><div class="flex justify-end gap-2 border-t border-default pt-4"><UButton type="button" color="neutral" variant="outline" label="Cancel" @click="drawerOpen = false" /><UButton type="submit" :loading="saving" :label="editingId == null ? 'Add report' : 'Save changes'" /></div></form></template>
    </USlideover>

    <UModal
      v-model:open="viewOpen"
      :ui="{ overlay: 'z-[1100]', content: 'z-[1101] sm:max-w-md' }"
      title="Sales receipt"
      description="Sales report receipt"
    >
      <template #body>
        <div v-if="selectedReport" class="mx-auto max-w-sm border border-dashed border-default bg-elevated p-5 font-mono text-sm shadow-sm">
          <div class="border-b border-dashed border-default pb-4 text-center">
            <p class="text-lg font-bold tracking-[0.2em]">SALES RECEIPT</p>
            <p class="mt-1 text-xs text-muted">21ST CENTURY ELECTRONICS</p>
          </div>
          <div class="space-y-2 border-b border-dashed border-default py-4 text-xs">
            <div class="flex justify-between gap-4"><span class="text-muted">Report by</span><span>{{ selectedReport.report.reportBy }}</span></div>
            <div class="flex justify-between gap-4"><span class="text-muted">Created</span><span>{{ formatDateTime(selectedReport.report.createdTime) }}</span></div>
            <div class="flex justify-between gap-4"><span class="text-muted">Edited</span><span>{{ formatDateTime(selectedReport.report.editTime) }}</span></div>
          </div>
          <div class="space-y-3 border-b border-dashed border-default py-4">
            <div class="flex justify-between gap-4"><span>EFTPOS</span><span>{{ formatMoney(Number(selectedReport.report.efpos.amount)) }}</span></div>
            <div class="flex justify-between gap-4"><span>Cash</span><span>{{ formatMoney(Number(selectedReport.report.cash.amount)) }}</span></div>
          </div>
          <div class="flex justify-between gap-4 pt-4 text-base font-bold"><span>TOTAL</span><span>{{ formatMoney(Number(selectedReport.report.total.amount)) }}</span></div>
          <p class="pt-6 text-center text-xs text-muted">Thank you</p>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            label="Download PNG"
            icon="i-lucide-download"
            :loading="downloading"
            @click="downloadReceiptPng"
          />
          <UButton
            label="Print label"
            icon="i-lucide-printer"
            color="neutral"
            variant="outline"
            @click="openLabelPrinter(selectedReport)"
          />
          <UButton label="Close" color="neutral" variant="outline" @click="viewOpen = false" />
        </div>
      </template>
    </UModal>
    <SalesLabelPrintPopUp v-model:open="labelOpen" :report="selectedReport" />
  </section>
</template>
