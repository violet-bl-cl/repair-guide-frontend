<script setup lang="ts">
import {
  updateGeneralCustomer,
  type AdditionalDevice,
  type ContactHistory,
  type GeneralCustomer,
  type PaymentHistory,
} from '@/api/generalCustomerApi'
import axios from 'axios'
import { computed, reactive, ref, watch } from 'vue'
import {
  commonGeneralCustomerIssues,
  generalCustomerDeviceTypes,
} from '@/constants/generalCustomer'
import { useBrands } from '@/composables/useBrands'
import { useCategoryItems } from '@/composables/useCategoryItems'
import { useDeviceDropdownOptions } from '@/composables/useDeviceDropdownOptions'
import { formatPhoneNumber } from '@/utils/phoneNumber'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import { updateRequest, type RequestRecord } from '@/api/requestApi'

const props = defineProps<{
  customer: (GeneralCustomer | RequestRecord) | null
  resource?: 'general' | 'request'
}>()
const emit = defineEmits<{ saved: [] }>()
const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const { brands, loadBrands } = useBrands()
const { items: issueItems, loadItems: loadIssues } = useCategoryItems('issue')
const { deviceModelOptions, deviceNameOptions, loadDeviceDropdownOptions } = useDeviceDropdownOptions()
const saving = ref(false)
const customerId = computed(() =>
  props.resource === 'request'
    ? (props.customer as RequestRecord | null)?.requestId ?? props.customer?.generalId ?? props.customer?.id
    : props.customer?.generalId ?? props.customer?.id,
)
const brandOptions = computed(() => [
  ...new Set([...brands.value.map((brand) => brand.name), form.brand].filter(Boolean)),
])
const deviceTypeOptions = computed(() => [
  ...new Set([...generalCustomerDeviceTypes, form.deviceType].filter(Boolean)),
])
const issueTags = computed(() => issueItems.value.length ? issueItems.value.map((item) => item.name) : commonGeneralCustomerIssues)
const additionalDevicesInvalid = computed(() => form.additionalDevices.some((device) =>
  !device.deviceType.trim() ||
  !device.deviceModel.trim() ||
  !device.brand.trim() ||
  !device.issues.trim() ||
  !Number.isFinite(Number(device.amount)) ||
  Number(device.amount) < 0,
))

loadBrands()
loadIssues()
loadDeviceDropdownOptions()

const form = reactive({
  customerName: '',
  phoneNumber: '',
  deviceType: '',
  deviceModel: '',
  deviceName: '',
  brand: '',
  issues: '',
  pickedDates: '',
  pickedUp: false,
  warrentyActive: false,
  serviceCharge: 0,
  paymentHistories: [] as (PaymentHistory & { payedDate: string })[],
  contactHistories: [] as (ContactHistory & { contactDate: string })[],
  additionalDevices: [] as (Omit<AdditionalDevice, 'pickedDates'> & { pickedDates: string })[],
})

function toLocalDateTime(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function toIsoDateTime(value: string) {
  return value ? new Date(value).toISOString() : undefined
}

function updatePhoneNumber(value: string | number) {
  form.phoneNumber = formatPhoneNumber(String(value))
}

function loadCustomer(customer: GeneralCustomer) {
  const details = customer.customer as Partial<GeneralCustomer['customer']> | undefined
  const payments = Array.isArray(details?.paymentHistories) ? details.paymentHistories : []
  const contacts = Array.isArray(customer.contactHistories) ? customer.contactHistories : []
  const additionalDevices = Array.isArray(details?.additionalDevices) ? details.additionalDevices : []

  form.customerName = String(details?.customerName ?? '')
  form.phoneNumber = String(details?.phoneNumber ?? '')
  form.deviceType = String(details?.deviceType ?? '')
  form.deviceModel = String(details?.deviceModel ?? '')
  form.deviceName = String(details?.deviceName ?? '')
  form.brand = String(details?.brand ?? '')
  form.issues = String(details?.issues ?? '')
  form.pickedDates = toLocalDateTime(details?.pickedDates)
  form.pickedUp = details?.pickedUp ?? false
  form.warrentyActive = details?.warrentyActive ?? false
  form.serviceCharge = Number(customer.serviceCharge) || 0
  form.paymentHistories = payments.map((payment) => ({
    deposit: Number(payment.deposit) || 0,
    payedDate: toLocalDateTime(payment.payedDate),
  }))
  form.contactHistories = contacts.map((contact) => ({
    notes: String(contact.notes ?? ''),
    contactDate: toLocalDateTime(contact.contactDate),
  }))
  form.additionalDevices = additionalDevices.map((device) => ({
    deviceType: String(device.deviceType ?? ''),
    deviceModel: String(device.deviceModel ?? ''),
    brand: String(device.brand ?? ''),
    issues: String(device.issues ?? ''),
    pickedDates: toLocalDateTime(device.pickedDates),
    amount: Number(device.amount) || 0,
  }))
}

watch(
  [open, () => props.customer],
  ([isOpen, customer]) => {
    if (isOpen && customer) loadCustomer(customer)
  },
  { immediate: true },
)

function addPayment() {
  form.paymentHistories.push({ deposit: 0, payedDate: '' })
}

function addContact() {
  form.contactHistories.push({ notes: '', contactDate: '' })
}

function addAdditionalDevice() {
  form.additionalDevices.push({
    deviceType: '',
    deviceModel: '',
    brand: '',
    issues: '',
    pickedDates: '',
    amount: 0,
  })
}

function appendIssueTag(tag: string) {
  const issues = form.issues
    .split(',')
    .map((issue) => issue.trim())
    .filter(Boolean)
  if (issues.some((issue) => issue.toLowerCase() === tag.toLowerCase())) return
  form.issues = [...issues, tag].join(', ')
}

async function saveChanges() {
  if (saving.value || customerId.value == null) return
  saving.value = true

  try {
    const updatePayload = {
      customer: {
        customerName: form.customerName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        deviceType: form.deviceType.trim(),
        deviceModel: form.deviceModel.trim(),
        deviceName: form.deviceName.trim(),
        brand: form.brand.trim(),
        issues: form.issues.trim(),
        ...(form.pickedDates ? { pickedDates: toIsoDateTime(form.pickedDates) } : {}),
        pickedUp: form.pickedUp,
        warrentyActive: form.warrentyActive,
        paymentHistories: form.paymentHistories.map((payment) => ({
          deposit: Number(payment.deposit),
          ...(payment.payedDate ? { payedDate: toIsoDateTime(payment.payedDate) } : {}),
        })),
        additionalDevices: form.additionalDevices.map((device) => ({
          deviceType: device.deviceType.trim(),
          deviceModel: device.deviceModel.trim(),
          brand: device.brand.trim(),
          issues: device.issues.trim(),
          ...(device.pickedDates ? { pickedDates: toIsoDateTime(device.pickedDates) } : {}),
          amount: Number(device.amount),
        })),
      },
      serviceCharge: Number(form.serviceCharge),
      contactHistories: form.contactHistories.map((contact) => ({
        notes: contact.notes.trim(),
        ...(contact.contactDate ? { contactDate: toIsoDateTime(contact.contactDate) } : {}),
      })),
    }
    if (props.resource === 'request') await updateRequest(customerId.value, updatePayload)
    else await updateGeneralCustomer(customerId.value, updatePayload)

    toast.add({ title: props.resource === 'request' ? 'Request updated' : 'Customer updated', color: 'success' })
    open.value = false
    emit('saved')
  } catch (saveError) {
    const message = axios.isAxiosError(saveError)
      ? (saveError.response?.data?.message ?? saveError.message)
      : (saveError as Error).message
    toast.add({ title: 'Could not update customer', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001]' }"
    title="Edit customer"
    description="Update customer, service, payment, and contact details."
  >
    <template #body>
      <form class="space-y-5" @submit.prevent="saveChanges">
        <section class="space-y-3">
          <h2 class="text-sm font-semibold">Customer details</h2>
          <UFormField label="Customer name" required>
            <UInput v-model="form.customerName" required class="w-full" />
          </UFormField>
          <UFormField label="Phone number" required>
            <UInput
              :model-value="form.phoneNumber"
              type="tel"
              required
              class="w-full"
              @update:model-value="updatePhoneNumber"
            />
          </UFormField>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <UFormField label="Device type" required>
              <USelect
                v-model="form.deviceType"
                :items="deviceTypeOptions"
                placeholder="Select device type"
                required
                class="w-full"
                :ui="{ content: 'z-[1100]' }"
              />
            </UFormField>
            <UFormField label="Device model" required>
              <USelectMenu
                v-model="form.deviceModel"
                :items="deviceModelOptions"
                searchable
                create-item
                @create="form.deviceModel = $event"
                placeholder="Search device model"
                required
                class="w-full"
                :ui="{ content: 'z-[1100]' }"
              />
            </UFormField>
            <UFormField label="Device name" required>
              <USelectMenu
                v-model="form.deviceName"
                :items="deviceNameOptions"
                searchable
                create-item
                @create="form.deviceName = $event"
                placeholder="Search device name"
                required
                class="w-full"
                :ui="{ content: 'z-[1100]' }"
              />
            </UFormField>
            <UFormField label="Brand" required>
              <USelect
                v-model="form.brand"
                :items="brandOptions"
                placeholder="Select brand"
                required
                class="w-full"
                :ui="{ content: 'z-[1100]' }"
              />
            </UFormField>
            <div class="space-y-1 sm:col-span-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label for="edit-customer-issues" class="text-sm font-medium">Issues</label>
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
                  id="edit-customer-issues"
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
            <UCheckbox
              v-model="form.warrentyActive"
              label="Warranty active"
              class="self-end pb-2"
            />
          </div>
        </section>

        <section class="space-y-3 border-t border-default pt-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold">Additional devices</h2>
              <p class="text-xs text-muted">Add or update extra devices for this job.</p>
            </div>
            <UButton
              type="button"
              size="xs"
              icon="i-lucide-plus"
              label="Add device"
              color="neutral"
              variant="outline"
              @click="addAdditionalDevice"
            />
          </div>
          <div
            v-for="(device, index) in form.additionalDevices"
            :key="index"
            class="rounded-md border border-default p-3"
          >
            <div class="mb-3 flex items-center justify-between gap-2">
              <h3 class="text-sm font-medium">Device {{ index + 1 }}</h3>
              <UButton
                type="button"
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                aria-label="Remove additional device"
                @click="form.additionalDevices.splice(index, 1)"
              />
            </div>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <UFormField label="Device type" required>
                <USelect v-model="device.deviceType" :items="deviceTypeOptions" required class="w-full" :ui="{ content: 'z-[1100]' }" />
              </UFormField>
              <UFormField label="Device model" required>
                <USelectMenu
                  v-model="device.deviceModel"
                  :items="deviceModelOptions"
                  searchable
                  create-item
                  @create="device.deviceModel = $event"
                  placeholder="Search device model"
                  required
                  class="w-full"
                  :ui="{ content: 'z-[1100]' }"
                />
              </UFormField>
              <UFormField label="Brand" required>
                <USelect v-model="device.brand" :items="brandOptions" required class="w-full" :ui="{ content: 'z-[1100]' }" />
              </UFormField>
              <UFormField label="Amount" required>
                <UInput v-model.number="device.amount" type="number" min="0" step="0.01" required class="w-full" />
              </UFormField>
              <UFormField label="Issues" required class="sm:col-span-2">
                <UTextarea v-model="device.issues" required class="w-full" />
              </UFormField>
              <UFormField label="Picked date">
                <UInput v-model="device.pickedDates" type="datetime-local" class="w-full" />
              </UFormField>
            </div>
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
              @click="addPayment"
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
              @click="addContact"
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
        <UButton label="Cancel" color="neutral" variant="outline" @click="open = false" />
        <UButton
          label="Save changes"
          icon="i-lucide-save"
          :loading="saving"
          :disabled="
            saving ||
            customerId == null ||
            !form.customerName?.trim() ||
            !form.phoneNumber?.trim() ||
            !form.deviceType?.trim() ||
            !form.deviceModel?.trim() ||
            !form.deviceName?.trim() ||
            !form.brand?.trim() ||
            form.serviceCharge < 0 ||
            form.paymentHistories.some((payment) => Number(payment.deposit) < 0) ||
            form.contactHistories.some((contact) => !contact.notes?.trim()) ||
            additionalDevicesInvalid
          "
          @click="saveChanges"
        />
      </div>
    </template>
  </USlideover>
</template>
