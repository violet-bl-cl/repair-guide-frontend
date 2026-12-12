<script setup lang="ts">
import type { SalesReport } from '@/api/salesReportApi'
import { sharedBlePrinter } from '@/hooks/bluetoothPrinter'
import { buildSalesLabelBytes, renderSalesLabel } from '@/hooks/salesLabelRender'
import type { SalesLabelForm } from '@/hooks/salesLabelSetup'
import { reactive, ref, watch, watchEffect } from 'vue'

type PrinterState = 'idle' | 'connecting' | 'connected' | 'printing'

const props = defineProps<{ report: SalesReport | null }>()
const open = defineModel<boolean>('open', { default: false })
const supported = typeof navigator !== 'undefined' && 'bluetooth' in navigator
const preview = ref<HTMLCanvasElement | null>(null)
const state = ref<PrinterState>('idle')
const statusMessage = ref('')
const statusIsError = ref(false)
const form = reactive<SalesLabelForm>({
  reportBy: '',
  efposAmount: '',
  cashAmount: '',
  totalAmount: '',
  createdTime: '',
  copies: 1,
  chunk: 100,
})
const printer = sharedBlePrinter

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

function fillForm(report: SalesReport | null) {
  form.reportBy = report?.report.reportBy ?? ''
  form.efposAmount = report?.report.efpos.amount ?? '0.00'
  form.cashAmount = report?.report.cash.amount ?? '0.00'
  form.totalAmount = report?.report.total.amount ?? '0.00'
  form.createdTime = formatDate(report?.report.createdTime)
  form.copies = 1
}

watch([() => props.report, open], ([report, isOpen]) => {
  if (isOpen) {
    fillForm(report)
    state.value = printer.connected ? 'connected' : 'idle'
  }
}, { immediate: true })

watchEffect(() => {
  if (preview.value) renderSalesLabel(preview.value, form)
})

async function connect() {
  statusMessage.value = ''
  statusIsError.value = false
  state.value = 'connecting'
  try {
    const name = await printer.connect(() => {
      state.value = 'idle'
      statusMessage.value = 'The printer disconnected. Connect again to continue.'
      statusIsError.value = true
    })
    state.value = 'connected'
    statusMessage.value = `Connected to ${name}.`
  } catch (error) {
    state.value = 'idle'
    if ((error as Error).name !== 'NotFoundError') {
      statusMessage.value = (error as Error).message
      statusIsError.value = true
    }
  }
}

async function printLabel() {
  if (!props.report || !preview.value) return
  state.value = 'printing'
  statusMessage.value = ''
  try {
    await printer.send(buildSalesLabelBytes(form, preview.value), {
      chunkSize: Math.max(20, Number(form.chunk) || 100),
    })
    statusMessage.value = 'Sales label sent to the printer.'
  } catch (error) {
    statusMessage.value = `Printing failed: ${(error as Error).message}`
    statusIsError.value = true
  } finally {
    state.value = printer.connected ? 'connected' : 'idle'
  }
}

function disconnect() {
  printer.disconnect()
  state.value = 'idle'
  statusMessage.value = ''
}

</script>

<template>
  <USlideover v-model:open="open" side="right" :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }" title="Sales label" description="Connect to the label printer and print this sales summary.">
    <template #body>
      <div v-if="report" class="space-y-4">
        <UAlert v-if="!supported" color="error" variant="subtle" title="Bluetooth printing is not supported" description="Use Chrome or Edge over HTTPS or localhost." />
        <UAlert v-if="statusMessage" :color="statusIsError ? 'error' : 'success'" variant="subtle" :title="statusMessage" />
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm">{{ state === 'connected' || state === 'printing' ? 'Printer connected' : state === 'connecting' ? 'Connecting…' : 'Printer not connected' }}</p>
          <UButton v-if="state === 'idle' || state === 'connecting'" :label="state === 'connecting' ? 'Connecting…' : 'Connect printer'" icon="i-lucide-bluetooth" :disabled="!supported || state === 'connecting'" @click="connect" />
          <UButton v-else label="Disconnect" color="neutral" variant="outline" @click="disconnect" />
        </div>
        <p class="text-xs text-muted">50 × 20 mm. Bold black-and-white preview.</p>
        <section class="mx-auto w-full max-w-[700px] rounded-md border-2 border-default bg-white p-5 shadow-sm" aria-label="Sales label preview">
          <canvas ref="preview" class="block h-auto w-full" role="img" aria-label="Sales label preview" />
        </section>
        <UFormField label="Text size"><p class="text-sm font-medium text-muted">Extra-large bold text is used automatically so the printed label is easy to read.</p></UFormField>
        <UFormField label="Printer bytes per write"><UInputNumber v-model="form.chunk" :min="20" :max="512" :step="10" class="w-32" /></UFormField>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full items-end justify-between gap-2">
        <UFormField label="Print count"><UInputNumber v-model="form.copies" :min="1" :max="99" class="w-28" /></UFormField>
        <div class="flex gap-2"><UButton label="Cancel" color="neutral" variant="outline" :disabled="state === 'printing'" @click="open = false" /><UButton :label="state === 'printing' ? 'Printing…' : 'Print label'" icon="i-lucide-printer" :loading="state === 'printing'" :disabled="state !== 'connected' || !report" @click="printLabel" /></div>
      </div>
    </template>
  </USlideover>
</template>
