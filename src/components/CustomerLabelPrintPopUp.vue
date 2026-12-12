<script setup lang="ts">
import type { GeneralCustomer } from '@/api/generalCustomerApi'
import { sharedBlePrinter } from '@/hooks/bluetoothPrinter'
import { buildCustomerLabelBytes, renderCustomerLabel } from '@/hooks/customerLabelRender'
import type { CustomerLabelForm } from '@/hooks/customerLabelSetup'
import { onMounted, reactive, ref, watch, watchEffect } from 'vue'

type PrinterState = 'idle' | 'connecting' | 'connected' | 'printing'

const props = defineProps<{ customer: GeneralCustomer | null }>()
const open = defineModel<boolean>('open', { default: false })
const supported = typeof navigator !== 'undefined' && 'bluetooth' in navigator
const logoUrl = `${import.meta.env.BASE_URL}centuryBlack.png`
const form = reactive<CustomerLabelForm>({
  jobNumber: '',
  customerName: '',
  phoneNumber: '',
  textSize: 24,
  model: '',
  issues: '',
  createdDate: '',
  bookNumber: '0',
  copies: 1,
  chunk: 100,
  invert: false,
})
const state = ref<PrinterState>('idle')
const statusMessage = ref('')
const statusIsError = ref(false)
const logoError = ref('')
const logoImage = ref<HTMLImageElement | null>(null)
const preview = ref<HTMLCanvasElement | null>(null)
const warnings = ref<string[]>([])
const printer = sharedBlePrinter

function formatCreatedDate(customer: GeneralCustomer) {
  const value = customer.createdTime ?? customer.createdDate ?? customer.customer.createdTime
  if (!value) return '—'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function fillForm(customer: GeneralCustomer | null) {
  form.jobNumber = String(customer?.jobNumber ?? '—')
  form.customerName = String(customer?.customer.customerName ?? '—')
  form.phoneNumber = String(customer?.customer.phoneNumber ?? '—')
  form.model = String(customer?.customer.deviceModel ?? '')
  form.issues = String(customer?.customer.issues ?? '')
  form.createdDate = customer ? formatCreatedDate(customer) : ''
  form.bookNumber = '128'
  form.copies = 1
}

watch(
  [() => props.customer, open],
  ([customer, isOpen]) => {
    if (isOpen) {
      fillForm(customer)
      state.value = printer.connected ? 'connected' : 'idle'
    }
  },
  { immediate: true },
)

watchEffect(
  () => {
    if (preview.value) {
      warnings.value = renderCustomerLabel(preview.value, form, logoImage.value).warnings
    }
  },
  { flush: 'post' },
)

onMounted(() => {
  const image = new Image()
  image.onload = () => {
    logoImage.value = image
    logoError.value = ''
  }
  image.onerror = () => {
    logoError.value = 'Could not load the black-and-white company logo.'
  }
  image.src = logoUrl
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
    const printerError = error as Error
    if (printerError.name !== 'NotFoundError') {
      statusMessage.value = printerError.message
      statusIsError.value = true
    }
  }
}

async function printLabel() {
  if (!props.customer || !preview.value || !logoImage.value) return

  statusMessage.value = ''
  statusIsError.value = false
  state.value = 'printing'
  try {
    const bytes = buildCustomerLabelBytes(form, preview.value, logoImage.value)
    await printer.send(bytes, {
      chunkSize: Math.max(20, Number(form.chunk) || 100),
    })
    statusMessage.value = 'Customer label sent to the printer.'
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
  statusIsError.value = false
}

</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }"
    title="Customer Label"
    description="Connect to the label printer and print this customer's details."
  >
    <template #body>
      <div v-if="customer" class="space-y-4">
        <UAlert
          v-if="!supported"
          color="error"
          variant="subtle"
          title="Bluetooth printing is not supported"
          description="Use Chrome or Edge over HTTPS or localhost. Firefox and Safari do not support Web Bluetooth."
        />
        <UAlert
          v-if="logoError"
          color="error"
          variant="subtle"
          title="Could not load label logo"
          :description="logoError"
        />
        <UAlert
          v-if="statusMessage"
          :color="statusIsError ? 'error' : 'success'"
          variant="subtle"
          :title="statusMessage"
        />
        <ul v-if="warnings.length" class="space-y-1 text-sm text-amber-700" role="status">
          <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
        </ul>

        <div class="flex items-center justify-between gap-3">
          <p class="text-sm" :data-state="state">
            <template v-if="state === 'connected' || state === 'printing'">
              Printer connected
            </template>
            <template v-else-if="state === 'connecting'">Connecting to printer…</template>
            <template v-else>Printer not connected</template>
          </p>
          <UButton
            v-if="state === 'idle' || state === 'connecting'"
            :label="state === 'connecting' ? 'Connecting…' : 'Connect printer'"
            icon="i-lucide-bluetooth"
            :disabled="!supported || state === 'connecting'"
            @click="connect"
          />
          <UButton
            v-else-if="state === 'connected'"
            label="Disconnect"
            color="neutral"
            variant="outline"
            @click="disconnect"
          />
        </div>

        <p class="text-xs text-muted">50 × 20 mm. Preview and print are black and white.</p>
        <section
          class="mx-auto w-full max-w-[500px] rounded-md border border-default bg-white p-3 shadow-sm"
          aria-label="Customer label preview"
        >
          <canvas
            ref="preview"
            :aria-label="`Customer label for job ${form.jobNumber}`"
            class="block h-auto w-full"
            role="img"
          />
        </section>

        <UFormField label="Book number">
          <UInput v-model="form.bookNumber" type="text" autocomplete="off" class="w-full" />
        </UFormField>
        <UFormField label="Text size (12–64 px)">
          <UInputNumber v-model="form.textSize" :min="12" :max="64" :step="1" class="w-32" />
        </UFormField>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-end justify-between gap-2">
        <UFormField label="Print count">
          <UInputNumber v-model="form.copies" :min="1" :max="99" class="w-28" />
        </UFormField>
        <div class="flex gap-2">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            :disabled="state === 'printing'"
            @click="open = false"
          />
          <UButton
            :label="state === 'printing' ? 'Printing…' : 'Print label'"
            icon="i-lucide-printer"
            :loading="state === 'printing'"
            :disabled="state !== 'connected' || !logoImage || !customer"
            @click="printLabel"
          />
        </div>
      </div>
    </template>
  </USlideover>
</template>
