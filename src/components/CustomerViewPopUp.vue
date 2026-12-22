<script setup lang="ts">
import type { GeneralCustomer } from '@/api/generalCustomerApi'

const props = defineProps<{ customer: GeneralCustomer | null }>()
const open = defineModel<boolean>('open', { default: false })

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

function formatBoolean(value?: boolean) {
  return value == null ? '—' : value ? 'Yes' : 'No'
}

function warrantyEndDate(record: GeneralCustomer) {
  if (!record.customer.pickedUp || !record.customer.pickedDates) return null
  const pickupDate = new Date(record.customer.pickedDates)
  if (Number.isNaN(pickupDate.getTime())) return null

  const day = pickupDate.getDate()
  const endDate = new Date(pickupDate)
  endDate.setDate(1)
  endDate.setMonth(endDate.getMonth() + 1)
  endDate.setDate(
    Math.min(day, new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0).getDate()),
  )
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
  const formattedDate = new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(endDate)
  return `${warrantyEnd >= today ? 'Until' : 'Ended'} ${formattedDate}`
}

const createdDate = (record: GeneralCustomer) =>
  formatDateOnly(record.createdDate ?? record.createdTime ?? record.customer.createdTime)
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001] sm:max-w-3xl' }"
    title="Customer details"
    :description="customer?.customer.customerName ?? 'Customer record'"
  >
    <template #body>
      <div v-if="customer" class="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <div class="grid gap-3 sm:grid-cols-2">
          <section class="rounded-sm border border-default p-3">
            <h3 class="mb-2 text-sm font-semibold">Record</h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt class="text-muted">General ID</dt>
              <dd class="break-all text-right">{{ customer.generalId ?? customer.id ?? '—' }}</dd>
              <dt class="text-muted">Database ID</dt>
              <dd class="break-all text-right">{{ customer._id ?? '—' }}</dd>
              <dt class="text-muted">Job number</dt>
              <dd class="text-right tabular-nums">{{ customer.jobNumber ?? '—' }}</dd>
              <dt class="text-muted">Created</dt>
              <dd class="text-right">{{ createdDate(customer) }}</dd>
              <dt class="text-muted">Completed</dt>
              <dd class="text-right">
                {{ formatBoolean(customer.completed ?? customer.customer.completed) }}
              </dd>
              <dt class="text-muted">Fully paid</dt>
              <dd class="text-right">
                {{ formatBoolean(customer.isFullyPaid ?? customer.customer.isFullyPaid) }}
              </dd>
              <dt class="text-muted">Remaining payment</dt>
              <dd class="text-right tabular-nums">
                {{ formatMoney(customer.remainingPayment ?? customer.customer.remainingPayment) }}
              </dd>
              <dt class="text-muted">Service charge</dt>
              <dd class="text-right tabular-nums">{{ formatMoney(customer.serviceCharge) }}</dd>
            </dl>
          </section>

          <section class="rounded-sm border border-default p-3">
            <h3 class="mb-2 text-sm font-semibold">Customer</h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt class="text-muted">Name</dt>
              <dd class="text-right">{{ customer.customer.customerName || '—' }}</dd>
              <dt class="text-muted">Phone</dt>
              <dd class="text-right">{{ customer.customer.phoneNumber || '—' }}</dd>
              <dt class="text-muted">Device type</dt>
              <dd class="text-right">{{ customer.customer.deviceType || '—' }}</dd>
              <dt class="text-muted">Device model</dt>
              <dd class="text-right">{{ customer.customer.deviceModel || '—' }}</dd>
              <dt class="text-muted">Device name</dt>
              <dd class="text-right">{{ customer.customer.deviceName || '—' }}</dd>
              <dt class="text-muted">Brand</dt>
              <dd class="text-right">{{ customer.customer.brand || '—' }}</dd>
              <dt class="text-muted">Picked date</dt>
              <dd class="text-right">{{ formatDate(customer.customer.pickedDates) }}</dd>
              <dt class="text-muted">Picked up</dt>
              <dd class="text-right">{{ customer.customer.pickedUp ? 'Yes' : 'No' }}</dd>
              <dt class="text-muted">Warranty active</dt>
              <dd class="text-right">{{ formatBoolean(customer.customer.warrentyActive) }}</dd>
              <dt class="text-muted">Warranty</dt>
              <dd class="text-right">{{ warrantyLabel(customer) }}</dd>
            </dl>
            <div class="mt-3 border-t border-default pt-2">
              <h4 class="mb-1 text-xs font-semibold text-muted">Issues</h4>
              <p class="whitespace-pre-wrap text-sm">{{ customer.customer.issues || '—' }}</p>
            </div>
          </section>
        </div>

        <section class="rounded-sm border border-default p-3">
          <div class="mb-2 flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold">Payment histories</h3>
            <span class="text-xs text-muted">
              {{ customer.customer.paymentHistories?.length ?? 0 }} payment(s)
            </span>
          </div>
          <p v-if="!customer.customer.paymentHistories?.length" class="text-sm text-muted">
            No payment history
          </p>
          <ul v-else class="divide-y divide-default">
            <li
              v-for="(payment, index) in customer.customer.paymentHistories"
              :key="index"
              class="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span>Payment {{ index + 1 }}</span>
              <span class="text-right tabular-nums">
                {{ formatMoney(payment.deposit) }}
                <span class="ml-2 text-xs text-muted">{{ formatDate(payment.payedDate) }}</span>
              </span>
            </li>
          </ul>
        </section>

        <section class="rounded-sm border border-default p-3">
          <div class="mb-2 flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold">Additional devices</h3>
            <span class="text-xs text-muted">
              {{ customer.customer.additionalDevices?.length ?? 0 }} device(s)
            </span>
          </div>
          <p v-if="!customer.customer.additionalDevices?.length" class="text-sm text-muted">
            No additional devices
          </p>
          <div v-else class="space-y-3">
            <article
              v-for="(device, index) in customer.customer.additionalDevices"
              :key="index"
              class="rounded-sm border border-default p-3"
            >
              <div class="mb-2 flex items-center justify-between gap-3">
                <h4 class="text-sm font-medium">Device {{ index + 1 }}</h4>
                <span class="font-semibold tabular-nums">{{ formatMoney(device.amount) }}</span>
              </div>
              <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt class="text-muted">Type</dt>
                <dd class="text-right">{{ device.deviceType || '—' }}</dd>
                <dt class="text-muted">Model</dt>
                <dd class="text-right">{{ device.deviceModel || '—' }}</dd>
                <dt class="text-muted">Brand</dt>
                <dd class="text-right">{{ device.brand || '—' }}</dd>
                <dt class="text-muted">Picked date</dt>
                <dd class="text-right">{{ formatDate(device.pickedDates) }}</dd>
              </dl>
              <div class="mt-2 border-t border-default pt-2">
                <p class="text-xs font-semibold text-muted">Issues</p>
                <p class="mt-1 whitespace-pre-wrap text-sm">{{ device.issues || '—' }}</p>
              </div>
            </article>
          </div>
        </section>

        <section class="rounded-sm border border-default p-3">
          <div class="mb-2 flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold">Contact histories</h3>
            <span class="text-xs text-muted"
              >{{ customer.contactHistories?.length ?? 0 }} contact(s)</span
            >
          </div>
          <p v-if="!customer.contactHistories?.length" class="text-sm text-muted">
            No contact history
          </p>
          <ul v-else class="divide-y divide-default">
            <li v-for="(contact, index) in customer.contactHistories" :key="index" class="py-2">
              <p class="text-xs text-muted">{{ formatDate(contact.contactDate) }}</p>
              <p class="mt-1 whitespace-pre-wrap text-sm">{{ contact.notes || '—' }}</p>
            </li>
          </ul>
        </section>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end">
        <UButton label="Close" color="neutral" variant="outline" @click="open = false" />
      </div>
    </template>
  </UModal>
</template>
