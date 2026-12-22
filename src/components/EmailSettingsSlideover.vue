<script setup lang="ts">
import axios from 'axios'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import {
  getEmailSettings,
  getLowStockReportPdf,
  sendLowStockReport,
  updatePrimaryEmail,
} from '@/api/emailApi'
import { getWarrentyReportPdf } from '@/api/warrentyApi'

const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const primaryEmail = ref('')
const loading = ref(false)
const saving = ref(false)
const sendingLowStockReport = ref(false)
const previewingLowStockReport = ref(false)
const loadingLowStockPreview = ref(false)
const lowStockReportPreviewUrl = ref('')
const loadingWarrentyPreview = ref(false)
const warrentyReportPreviewUrl = ref('')
const previewTitle = ref('Low-stock report preview')
const previewDescription = ref('Preview of the current low-stock PDF report.')
const previewUrl = ref('')

const emailIsValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primaryEmail.value.trim()))

onBeforeUnmount(() => {
  if (lowStockReportPreviewUrl.value) URL.revokeObjectURL(lowStockReportPreviewUrl.value)
  if (warrentyReportPreviewUrl.value) URL.revokeObjectURL(warrentyReportPreviewUrl.value)
})

watch(open, async (isOpen) => {
  if (!isOpen || loading.value) return

  loading.value = true
  try {
    const settings = await getEmailSettings()
    primaryEmail.value = settings.primaryEmail ?? ''
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not load email settings', description: String(message), color: 'error' })
  } finally {
    loading.value = false
  }
})

async function save() {
  const email = primaryEmail.value.trim()
  if (!email || !emailIsValid.value || saving.value) return

  saving.value = true
  try {
    const settings = await updatePrimaryEmail(email)
    primaryEmail.value = settings.primaryEmail ?? email
    toast.add({ title: 'Primary email updated', color: 'success' })
    open.value = false
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not update primary email', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}

async function sendLowStock() {
  if (sendingLowStockReport.value || !emailIsValid.value) return

  sendingLowStockReport.value = true
  try {
    await sendLowStockReport()
    toast.add({ title: 'Low-stock report emailed', color: 'success' })
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not email low-stock report', description: String(message), color: 'error' })
  } finally {
    sendingLowStockReport.value = false
  }
}

async function previewLowStockReport() {
  if (loadingLowStockPreview.value || !emailIsValid.value) return

  loadingLowStockPreview.value = true
  try {
    const pdf = await getLowStockReportPdf()
    if (lowStockReportPreviewUrl.value) URL.revokeObjectURL(lowStockReportPreviewUrl.value)
    lowStockReportPreviewUrl.value = URL.createObjectURL(pdf)
    previewTitle.value = 'Low-stock report preview'
    previewDescription.value = 'Preview of the current low-stock PDF report.'
    previewUrl.value = lowStockReportPreviewUrl.value
    previewingLowStockReport.value = true
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not load low-stock PDF', description: String(message), color: 'error' })
  } finally {
    loadingLowStockPreview.value = false
  }
}

async function previewWarrentyReport() {
  if (loadingWarrentyPreview.value || !emailIsValid.value) return

  loadingWarrentyPreview.value = true
  try {
    const pdf = await getWarrentyReportPdf()
    if (warrentyReportPreviewUrl.value) URL.revokeObjectURL(warrentyReportPreviewUrl.value)
    warrentyReportPreviewUrl.value = URL.createObjectURL(pdf)
    previewTitle.value = 'Warranty report preview'
    previewDescription.value = 'Preview of the current warranty PDF report.'
    previewUrl.value = warrentyReportPreviewUrl.value
    previewingLowStockReport.value = true
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not load warranty PDF', description: String(message), color: 'error' })
  } finally {
    loadingWarrentyPreview.value = false
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001]', body: 'p-4 sm:p-6' }"
    title="Set Primary Email"
    description="Choose where sales reports should be sent."
  >
    <template #body>
      <form class="space-y-5" @submit.prevent="save">
        <div class="rounded-md bg-elevated px-3 py-2 text-sm text-muted">
          Sales and low-stock reports will be sent to this address.
        </div>
        <UFormField label="Primary email" required :error="primaryEmail && !emailIsValid ? 'Enter a valid email address.' : undefined">
          <UInput
            v-model="primaryEmail"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
            required
            class="w-full"
            :loading="loading"
          />
        </UFormField>
        <div class="rounded-md border border-default p-3">
          <div class="mb-3">
            <h2 class="text-sm font-semibold">Low-stock report</h2>
            <p class="mt-1 text-xs text-muted">Email the current low-stock parts report to the primary email.</p>
          </div>
          <UButton
            type="button"
            label="Email low-stock report"
            icon="i-lucide-mail"
            color="neutral"
            variant="outline"
            :loading="sendingLowStockReport"
            :disabled="!emailIsValid || loading || saving"
            @click="sendLowStock"
          />
          <UButton
            type="button"
            label="Preview PDF"
            icon="i-lucide-file-text"
            color="neutral"
            variant="outline"
            :loading="loadingLowStockPreview"
            :disabled="!emailIsValid || loading || saving"
            @click="previewLowStockReport"
          />
          <UButton
            type="button"
            label="Preview warranty PDF"
            icon="i-lucide-shield-check"
            color="neutral"
            variant="outline"
            :loading="loadingWarrentyPreview"
            :disabled="!emailIsValid || loading || saving"
            @click="previewWarrentyReport"
          />
        </div>
        <div class="flex justify-end gap-2 border-t border-default pt-4">
          <UButton type="button" label="Cancel" color="neutral" variant="outline" @click="open = false" />
          <UButton type="submit" label="Save email" icon="i-lucide-save" :loading="saving" :disabled="!emailIsValid || loading" />
        </div>
      </form>
    </template>
  </USlideover>
  <UModal
    v-model:open="previewingLowStockReport"
    :title="previewTitle"
    :description="previewDescription"
    :ui="{ overlay: 'z-[1100]', content: 'z-[1101] sm:max-w-5xl' }"
  >
    <template #body>
      <iframe
        :src="previewUrl"
        :title="previewTitle"
        class="h-[70vh] w-full rounded-md border border-default"
      />
    </template>
  </UModal>
</template>
