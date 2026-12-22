<script setup lang="ts">
import axios from 'axios'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import {
  createWarrenty,
  getWarranties,
  updateWarrenty,
  type Warrenty,
} from '@/api/warrentyApi'

const toast = useToast()
const rows = ref<Warrenty[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const error = ref('')
const drawerOpen = ref(false)
const viewOpen = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const selectedReport = ref<Warrenty | null>(null)
let controller: AbortController | null = null

const form = reactive({
  jobNumber: '',
  partProvider: '',
  purchaseDate: '',
  issueDate: '',
  issue: '',
})

const pageSizeOptions = [10, 25, 50, 100].map((value) => ({
  label: `${value} per page`,
  value,
}))
const rangeStart = computed(() => (total.value ? (page.value - 1) * pageSize.value + 1 : 0))
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, total.value))
const formIsValid = computed(() =>
  Number.isInteger(Number(form.jobNumber)) &&
  Number(form.jobNumber) >= 0 &&
  !!form.partProvider.trim() &&
  !!form.purchaseDate &&
  !!form.issueDate &&
  !!form.issue.trim(),
)

function recordId(record: Warrenty) {
  return record._id ?? record.id ?? null
}

function toDateInput(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function toIsoDate(value: string) {
  return new Date(`${value}T00:00:00`).toISOString()
}

function formatDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function resetForm() {
  form.jobNumber = ''
  form.partProvider = ''
  form.purchaseDate = ''
  form.issueDate = ''
  form.issue = ''
}

function openAdd() {
  editingId.value = null
  resetForm()
  drawerOpen.value = true
}

function openEdit(record: Warrenty) {
  const id = recordId(record)
  if (!id) return
  editingId.value = id
  form.jobNumber = String(record.jobNumber ?? '')
  form.partProvider = record.report.partProvider
  form.purchaseDate = toDateInput(record.report.purchaseDate)
  form.issueDate = toDateInput(record.report.issueDate)
  form.issue = record.report.issue
  drawerOpen.value = true
}

function openView(record: Warrenty) {
  selectedReport.value = record
  viewOpen.value = true
}

async function loadReports() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''
  try {
    const result = await getWarranties({ page: page.value, pageSize: pageSize.value }, current.signal)
    rows.value = result.data ?? []
    total.value = Number(result.total ?? 0)
  } catch (loadError) {
    if (axios.isCancel(loadError)) return
    error.value = 'Could not load warranty reports.'
  } finally {
    if (controller === current) loading.value = false
  }
}

async function saveReport() {
  if (!formIsValid.value || saving.value) return
  saving.value = true
  const payload = {
    jobNumber: Number(form.jobNumber),
    report: {
      partProvider: form.partProvider.trim(),
      purchaseDate: toIsoDate(form.purchaseDate),
      issueDate: toIsoDate(form.issueDate),
      issue: form.issue.trim(),
    },
  }

  try {
    if (editingId.value) {
      await updateWarrenty(editingId.value, payload)
      toast.add({ title: 'Warranty report updated', color: 'success' })
    } else {
      await createWarrenty(payload)
      toast.add({ title: 'Warranty report added', color: 'success' })
    }
    drawerOpen.value = false
    await loadReports()
  } catch (saveError) {
    const message = axios.isAxiosError(saveError)
      ? (saveError.response?.data?.message ?? saveError.message)
      : 'Request failed'
    toast.add({ title: 'Could not save warranty report', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}

watch([page, pageSize], loadReports, { immediate: true })
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <section class="mobile-page-shell flex h-[calc(100dvh-6rem)] min-h-0 flex-col gap-4">
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold">Warranty report</h1>
        <p class="mt-1 text-sm text-muted">Track warranty parts and reported issues.</p>
      </div>
      <div class="flex items-center gap-2">
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="outline"
          aria-label="Refresh warranty reports"
          :loading="loading"
          @click="loadReports"
        />
        <UButton icon="i-lucide-plus" label="Add warranty report" @click="openAdd" />
      </div>
    </header>

    <UAlert v-if="error" class="shrink-0" color="error" variant="subtle" :title="error" />

    <div class="relative min-h-0 flex-1 overflow-hidden rounded-md border border-default bg-default">
      <div class="h-full overflow-auto">
        <table class="w-full min-w-[900px] text-left text-sm">
          <thead class="bg-elevated text-xs uppercase text-muted">
            <tr>
              <th class="px-3 py-3">Job number</th>
              <th class="px-3 py-3">Created</th>
              <th class="px-3 py-3">Part provider</th>
              <th class="px-3 py-3">Purchase date</th>
              <th class="px-3 py-3">Issue date</th>
              <th class="px-3 py-3">Issue</th>
              <th class="px-3 py-3">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="(record, index) in rows" :key="recordId(record) ?? index" class="align-top">
              <td class="px-3 py-3 tabular-nums">{{ record.jobNumber }}</td>
              <td class="px-3 py-3 whitespace-nowrap">{{ formatDate(record.createdDate) }}</td>
              <td class="px-3 py-3 font-medium">{{ record.report.partProvider }}</td>
              <td class="px-3 py-3 whitespace-nowrap">{{ formatDate(record.report.purchaseDate) }}</td>
              <td class="px-3 py-3 whitespace-nowrap">{{ formatDate(record.report.issueDate) }}</td>
              <td class="max-w-80 px-3 py-3">
                <span class="line-clamp-2" :title="record.report.issue">{{ record.report.issue }}</span>
              </td>
              <td class="px-3 py-3">
                <div class="flex gap-1">
                  <UButton icon="i-lucide-eye" color="neutral" variant="outline" aria-label="View warranty report" @click="openView(record)" />
                  <UButton icon="i-lucide-pencil" color="neutral" variant="outline" aria-label="Edit warranty report" :disabled="!recordId(record)" @click="openEdit(record)" />
                </div>
              </td>
            </tr>
            <tr v-if="!loading && rows.length === 0">
              <td colspan="7" class="px-3 py-12 text-center text-muted">No warranty reports found. Add your first report to get started.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-default/70">
        <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
      </div>
    </div>

    <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <div class="flex items-center gap-2">
        <span>{{ rangeStart }}–{{ rangeEnd }} of {{ total }}</span>
        <USelect v-model="pageSize" :items="pageSizeOptions" value-key="value" class="w-36" />
      </div>
      <UPagination v-model:page="page" color="neutral" active-color="neutral" :items-per-page="pageSize" :total="total" />
    </footer>

    <USlideover
      v-model:open="drawerOpen"
      side="right"
      :dismissible="false"
      :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }"
      :title="editingId ? 'Edit warranty report' : 'Add warranty report'"
      description="Enter the warranty part and issue details."
    >
      <template #body>
        <form class="space-y-4" @submit.prevent="saveReport">
          <UFormField label="Job number" required>
            <UInput v-model="form.jobNumber" type="number" min="0" step="1" required class="w-full" />
          </UFormField>
          <UFormField label="Part provider" required>
            <UInput v-model="form.partProvider" required class="w-full" />
          </UFormField>
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField label="Purchase date" required>
              <UInput v-model="form.purchaseDate" type="date" required class="w-full" />
            </UFormField>
            <UFormField label="Issue date" required>
              <UInput v-model="form.issueDate" type="date" required class="w-full" />
            </UFormField>
          </div>
          <UFormField label="Issue" required>
            <UTextarea v-model="form.issue" required class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2 border-t border-default pt-4">
            <UButton type="button" label="Cancel" color="neutral" variant="outline" @click="drawerOpen = false" />
            <UButton type="submit" :label="editingId ? 'Save changes' : 'Add report'" :loading="saving" :disabled="!formIsValid" />
          </div>
        </form>
      </template>
    </USlideover>

    <UModal v-model:open="viewOpen" title="Warranty report" description="Warranty report details">
      <template #body>
        <div v-if="selectedReport" class="space-y-4">
          <div class="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
            <span class="text-muted">Job number</span><span class="text-right tabular-nums">{{ selectedReport.jobNumber }}</span>
            <span class="text-muted">Created</span><span class="text-right">{{ formatDate(selectedReport.createdDate) }}</span>
            <span class="text-muted">Part provider</span><span class="text-right">{{ selectedReport.report.partProvider }}</span>
            <span class="text-muted">Purchase date</span><span class="text-right">{{ formatDate(selectedReport.report.purchaseDate) }}</span>
            <span class="text-muted">Issue date</span><span class="text-right">{{ formatDate(selectedReport.report.issueDate) }}</span>
          </div>
          <div class="border-t border-default pt-3">
            <p class="text-xs font-semibold text-muted">Issue</p>
            <p class="mt-1 whitespace-pre-wrap text-sm">{{ selectedReport.report.issue }}</p>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end">
          <UButton label="Close" color="neutral" variant="outline" @click="viewOpen = false" />
        </div>
      </template>
    </UModal>
  </section>
</template>
