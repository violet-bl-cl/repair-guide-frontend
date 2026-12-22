<script setup lang="ts">
import axios from 'axios'
import { computed, reactive, ref } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import { addRequest, type AddRequest } from '@/api/requestApi'
import type { ContactHistory, PaymentHistory } from '@/api/generalCustomerApi'
import { generalCustomerDeviceTypes } from '@/constants/generalCustomer'
import { useBrands } from '@/composables/useBrands'
import { formatPhoneNumber } from '@/utils/phoneNumber'
import { useDeviceDropdownOptions } from '@/composables/useDeviceDropdownOptions'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [] }>()
const toast = useToast()
const { brands, loadBrands } = useBrands()
const { deviceModelOptions, deviceNameOptions, loadDeviceDropdownOptions } = useDeviceDropdownOptions()
const saving = ref(false)

const form = reactive({
  requestType: '', requestNumber: '', customerName: '', phoneNumber: '', deviceType: '',
  deviceModel: '', deviceName: '', brand: '', issues: '', pickedDates: '', pickedUp: false,
  warrentyActive: false, serviceCharge: 0,
  paymentHistories: [] as (PaymentHistory & { payedDate: string })[],
  contactHistories: [] as (ContactHistory & { contactDate: string })[],
})

loadBrands()
loadDeviceDropdownOptions()
const brandOptions = computed(() => brands.value.map((brand) => brand.name))
const validationMessages = computed(() => {
  const messages: string[] = []
  if (!form.requestType.trim()) messages.push('Enter a request type.')
  if (!form.customerName.trim()) messages.push('Enter a customer name.')
  if (!form.phoneNumber.trim()) messages.push('Enter a phone number.')
  if (!form.deviceType.trim()) messages.push('Select a device type.')
  if (!form.deviceModel.trim()) messages.push('Enter a device model.')
  if (!form.deviceName.trim()) messages.push('Enter a device name.')
  if (!form.brand.trim()) messages.push('Select a brand.')
  if (!form.issues.trim()) messages.push('Enter the repair issues.')
  if (form.serviceCharge < 0) messages.push('Service charge cannot be negative.')
  if (form.paymentHistories.some((payment) => Number(payment.deposit) < 0)) messages.push('Payment deposits cannot be negative.')
  if (form.contactHistories.some((contact) => !contact.notes.trim())) messages.push('Enter notes for each contact history.')
  return messages
})

function newPayment() { return { deposit: 0, payedDate: '' } }
function newContact() { return { notes: '', contactDate: '' } }
function updatePhone(value: string | number) { form.phoneNumber = formatPhoneNumber(String(value)) }
function reset() {
  Object.assign(form, { requestType: '', requestNumber: '', customerName: '', phoneNumber: '', deviceType: '', deviceModel: '', deviceName: '', brand: '', issues: '', pickedDates: '', pickedUp: false, warrentyActive: false, serviceCharge: 0, paymentHistories: [], contactHistories: [] })
}
async function save() {
  if (saving.value || validationMessages.value.length) return
  saving.value = true
  const payload: AddRequest = {
    requestType: form.requestType.trim(),
    ...(form.requestNumber ? { requestNumber: Number(form.requestNumber) } : {}),
    customer: {
      customerName: form.customerName.trim(), phoneNumber: form.phoneNumber.trim(), deviceType: form.deviceType.trim(), deviceModel: form.deviceModel.trim(), deviceName: form.deviceName.trim(), brand: form.brand.trim(), issues: form.issues.trim(),
      ...(form.pickedDates ? { pickedDates: new Date(form.pickedDates).toISOString() } : {}),
      pickedUp: form.pickedUp, warrentyActive: form.warrentyActive,
      ...(form.paymentHistories.length ? { paymentHistories: form.paymentHistories.map((payment) => ({ deposit: Number(payment.deposit), ...(payment.payedDate ? { payedDate: new Date(payment.payedDate).toISOString() } : {}) })) } : {}),
    },
    serviceCharge: Number(form.serviceCharge),
    ...(form.contactHistories.length ? { contactHistories: form.contactHistories.map((contact) => ({ notes: contact.notes.trim(), ...(contact.contactDate ? { contactDate: new Date(contact.contactDate).toISOString() } : {}) })) } : {}),
  }
  try {
    await addRequest(payload)
    toast.add({ title: 'Request added', color: 'success' })
    reset(); open.value = false; emit('saved')
  } catch (error) {
    const message = axios.isAxiosError(error) ? error.response?.data?.message ?? error.message : 'Request failed'
    toast.add({ title: 'Could not add request', description: String(message), color: 'error' })
  } finally { saving.value = false }
}
</script>

<template>
  <USlideover v-model:open="open" side="right" :dismissible="false" :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }" title="Add request" description="Enter request, customer, service, payment, and contact details.">
    <template #body>
      <form class="space-y-5" @submit.prevent="save">
        <UAlert v-if="validationMessages.length" color="error" variant="subtle" title="Please complete the required fields" :description="validationMessages.join(' ')" />
        <section class="space-y-3"><h2 class="text-sm font-semibold">Request and customer details</h2><div class="grid gap-3 sm:grid-cols-2"><UFormField label="Request type" required><UInput v-model="form.requestType" required class="w-full" /></UFormField><UFormField label="Request number"><UInput v-model="form.requestNumber" type="number" min="0" class="w-full" /></UFormField><UFormField label="Customer name" required><UInput v-model="form.customerName" required class="w-full" /></UFormField><UFormField label="Phone number" required><UInput :model-value="form.phoneNumber" required class="w-full" @update:model-value="updatePhone" /></UFormField><UFormField label="Device type" required><USelect v-model="form.deviceType" :items="generalCustomerDeviceTypes" required class="w-full" :ui="{ content: 'z-[1200]' }" /></UFormField><UFormField label="Device model" required><USelectMenu v-model="form.deviceModel" :items="deviceModelOptions" searchable placeholder="Search device model" required class="w-full" :ui="{ content: 'z-[1200]' }" /></UFormField><UFormField label="Device name" required><USelectMenu v-model="form.deviceName" :items="deviceNameOptions" searchable placeholder="Search device name" required class="w-full" :ui="{ content: 'z-[1200]' }" /></UFormField><UFormField label="Brand" required><USelect v-model="form.brand" :items="brandOptions" required class="w-full" :ui="{ content: 'z-[1200]' }" /></UFormField><UFormField label="Service charge" required><UInput v-model.number="form.serviceCharge" type="number" min="0" step="0.01" required class="w-full" /></UFormField></div><UFormField label="Issues" required><UTextarea v-model="form.issues" required class="w-full" /></UFormField><UFormField label="Picked date"><UInput v-model="form.pickedDates" type="datetime-local" class="w-full" /></UFormField><div class="flex flex-wrap gap-5"><UCheckbox v-model="form.pickedUp" label="Picked up" /><UCheckbox v-model="form.warrentyActive" label="Warranty active" /></div></section>
        <section class="space-y-3 border-t border-default pt-4"><div class="flex items-center justify-between"><h2 class="text-sm font-semibold">Payment histories</h2><UButton type="button" size="xs" icon="i-lucide-plus" label="Add payment" color="neutral" variant="outline" @click="form.paymentHistories.push(newPayment())" /></div><div v-for="(payment, index) in form.paymentHistories" :key="index" class="grid grid-cols-[1fr_1fr_auto] items-end gap-2"><UFormField :label="`Deposit ${index + 1}`"><UInput v-model.number="payment.deposit" type="number" min="0" step="0.01" /></UFormField><UFormField label="Paid date"><UInput v-model="payment.payedDate" type="datetime-local" /></UFormField><UButton type="button" icon="i-lucide-trash-2" color="error" variant="ghost" aria-label="Remove payment" @click="form.paymentHistories.splice(index, 1)" /></div><p v-if="!form.paymentHistories.length" class="text-xs text-muted">No payments added.</p></section>
        <section class="space-y-3 border-t border-default pt-4"><div class="flex items-center justify-between"><h2 class="text-sm font-semibold">Contact histories</h2><UButton type="button" size="xs" icon="i-lucide-plus" label="Add contact" color="neutral" variant="outline" @click="form.contactHistories.push(newContact())" /></div><div v-for="(contact, index) in form.contactHistories" :key="index" class="grid grid-cols-[1fr_auto] items-end gap-2"><UFormField :label="`Notes ${index + 1}`" class="min-w-0"><UTextarea v-model="contact.notes" required class="w-full" /></UFormField><UButton type="button" icon="i-lucide-trash-2" color="error" variant="ghost" aria-label="Remove contact" @click="form.contactHistories.splice(index, 1)" /><UFormField label="Contact date" class="col-span-2"><UInput v-model="contact.contactDate" type="datetime-local" /></UFormField></div><p v-if="!form.contactHistories.length" class="text-xs text-muted">No contact history added.</p></section>
        <div class="flex justify-end gap-2 border-t border-default pt-4"><UButton type="button" label="Cancel" color="neutral" variant="outline" :disabled="saving" @click="open = false" /><UButton type="submit" label="Add request" color="neutral" :loading="saving" /></div>
      </form>
    </template>
  </USlideover>
</template>
